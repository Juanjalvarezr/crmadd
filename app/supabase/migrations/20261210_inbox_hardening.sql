-- ============================================================
-- CRM DESEO DIGITAL - Inbox hardening (ingest_openwa_message)
-- - Solo texto no vacio queda 'recibido' (procesable por IA).
-- - Media/no-texto/cuerpo vacio y chats no privados
--   (grupos @g.us, newsletters, broadcast) quedan 'cancelado'
--   para visibilidad en inbox sin envenenar el pipeline IA.
-- - Idempotente: CREATE OR REPLACE, se puede re-ejecutar.
-- ============================================================

CREATE OR REPLACE FUNCTION public.ingest_openwa_message(m jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_external_id text;
  v_chat_id text;
  v_domain text;
  v_phone text;
  v_nombre text;
  v_body text;
  v_tipo text;
  v_ts timestamptz;
  v_estado text;
  v_channel_id bigint := 1;
  v_contact_id bigint;
  v_conv_id bigint;
  v_msg_id bigint;
BEGIN
  v_external_id := m->>'waMessageId';
  v_chat_id := m->>'chatId';
  v_domain := lower(split_part(coalesce(v_chat_id, ''), '@', 2));
  v_phone := regexp_replace(coalesce(m->>'from', v_chat_id, ''), '\D', '', 'g');
  v_nombre := m->>'chatName';
  v_body := coalesce(m->>'body', '');
  v_tipo := coalesce(m->>'type', 'texto');
  v_ts := to_timestamp(coalesce((m->>'timestamp')::bigint, extract(epoch from now())::bigint));

  IF v_external_id IS NULL OR v_external_id = '' THEN
    RETURN jsonb_build_object('status','error','reason','sin waMessageId');
  END IF;

  -- Idempotencia: si ya existe el mensaje, skip
  SELECT id INTO v_msg_id FROM public.conversation_messages WHERE external_id = v_external_id LIMIT 1;
  IF v_msg_id IS NOT NULL THEN
    RETURN jsonb_build_object('status','skipped','message_id',v_msg_id);
  END IF;

  IF v_phone = '' THEN
    RETURN jsonb_build_object('status','error','reason','sin telefono');
  END IF;

  -- Solo texto no vacio en chats privados es procesable por la IA.
  -- El resto queda registrado como 'cancelado' (visible en inbox,
  -- sin consumir la cola de la IA ni generar huerfanos).
  v_estado := CASE
    WHEN v_tipo <> 'text' THEN 'cancelado'
    WHEN btrim(v_body) = '' THEN 'cancelado'
    WHEN v_domain IN ('g.us','newsletter','broadcast','status') THEN 'cancelado'
    ELSE 'recibido'
  END;

  -- Upsert contacto (external_id = telefono/digitos normalizado)
  INSERT INTO public.channel_contacts (channel_id, external_id, nombre, telefono, metadata, actualizado_en)
  VALUES (v_channel_id, v_phone, v_nombre, v_phone,
          jsonb_build_object('pushName', v_nombre, 'chatId', v_chat_id), now())
  ON CONFLICT (channel_id, external_id) DO UPDATE SET
    nombre = coalesce(excluded.nombre, public.channel_contacts.nombre),
    telefono = coalesce(excluded.telefono, public.channel_contacts.telefono),
    metadata = coalesce(public.channel_contacts.metadata, '{}'::jsonb) || excluded.metadata,
    actualizado_en = now()
  RETURNING id INTO v_contact_id;

  -- Get or create conversacion
  SELECT id INTO v_conv_id FROM public.conversations
    WHERE channel_id = v_channel_id AND contact_id = v_contact_id LIMIT 1;
  IF v_conv_id IS NULL THEN
    INSERT INTO public.conversations (channel_id, contact_id, estado, ultimo_mensaje, ultimo_mensaje_en)
    VALUES (v_channel_id, v_contact_id, 'abierta', v_body, v_ts)
    RETURNING id INTO v_conv_id;
  ELSE
    UPDATE public.conversations
      SET ultimo_mensaje = v_body, ultimo_mensaje_en = v_ts, actualizado_en = now()
      WHERE id = v_conv_id;
  END IF;

  -- Insert mensaje inbound
  INSERT INTO public.conversation_messages
    (conversation_id, external_id, direccion, tipo, cuerpo, estado, enviado_por, creado_en)
  VALUES (v_conv_id, v_external_id, 'inbound', v_tipo, v_body, v_estado, m->>'from', v_ts)
  RETURNING id INTO v_msg_id;

  -- Auditoria raw log
  INSERT INTO public.webhook_events_log (canal, external_id, raw, status, procesado_en)
  VALUES ('openwa', v_external_id, m, 'processed', now());

  RETURN jsonb_build_object('status','inserted','message_id',v_msg_id,'conversation_id',v_conv_id,'estado',v_estado);
END;
$$;

GRANT EXECUTE ON FUNCTION public.ingest_openwa_message(jsonb) TO anon, authenticated, service_role;
