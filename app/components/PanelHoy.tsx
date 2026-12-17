import { useMemo } from "react";
import { useNavigate } from "react-router";
import { Paper, Typography, Box, Chip, Button, Stack } from "@mui/material";
import { FiCheckCircle, FiClock, FiAlertTriangle, FiFileText } from "react-icons/fi";
import { BRAND } from "../theme";

interface Props {
  tareas: any[];
  facturas: any[];
}

const normEstado = (e?: string) => String(e || "").toLowerCase();
const inicioDia = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const aFecha = (v?: string) => {
  if (!v) return null;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
};

export default function PanelHoy({ tareas, facturas }: Props) {
  const navigate = useNavigate();

  const { vencidas, hoy, proximas, facturasVencidas, facturasPorVencer } = useMemo(() => {
    const hoyD = inicioDia(new Date());
    const limite = new Date(hoyD.getTime() + 3 * 86400000);

    const activas = (tareas || []).filter((t: any) => normEstado(t.estado) !== "completada");
    const conFecha = activas
      .map((t: any) => ({ t, f: aFecha(t.fecha_vencimiento || t.fecha) }))
      .filter((x: any) => x.f);

    const manana = new Date(hoyD.getTime() + 86400000);
    const vencidas = conFecha.filter((x: any) => x.f < hoyD);
    const hoyL = conFecha.filter((x: any) => x.f >= hoyD && x.f < manana);
    const proximasL = conFecha.filter((x: any) => x.f >= manana && x.f <= limite);

    const facturasActivas = (facturas || []).filter((f: any) => {
      const e = normEstado(f.estado);
      return e !== "pagada" && e !== "anulada";
    });
    const fv = facturasActivas
      .map((f: any) => ({ f, d: aFecha(f.fecha_vencimiento) }))
      .filter((x: any) => x.d);
    const facturasVencidasL = fv.filter((x: any) => x.d < hoyD);
    const facturasPorVencerL = fv.filter((x: any) => x.d >= hoyD && x.d <= limite);

    return {
      vencidas: vencidas.map((x: any) => x.t),
      hoy: hoyL.map((x: any) => x.t),
      proximas: proximasL.map((x: any) => x.t),
      facturasVencidas: facturasVencidasL.map((x: any) => x.f),
      facturasPorVencer: facturasPorVencerL.map((x: any) => x.f),
    };
  }, [tareas, facturas]);

  const vacio =
    vencidas.length + hoy.length + proximas.length + facturasVencidas.length + facturasPorVencer.length === 0;
  if (vacio) return null;

  const fmtFecha = (v?: string) => {
    const d = aFecha(v);
    return d ? d.toLocaleDateString("es-CO", { day: "numeric", month: "short" }) : "";
  };

  const seccion = (
    titulo: string,
    items: any[],
    render: (it: any) => { titulo: string; detalle?: string; color: string },
    onVer: () => void
  ) => (
    <Box sx={{ flex: "1 1 220px", minWidth: 200 }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 0.5 }}>
        <Typography variant="caption" sx={{ fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.04em", color: "text.secondary" }}>
          {titulo} ({items.length})
        </Typography>
        <Button size="small" onClick={onVer} sx={{ minWidth: 0, fontSize: "0.7rem", p: "2px 6px" }}>Ver</Button>
      </Box>
      <Stack spacing={0.5}>
        {items.slice(0, 5).map((it: any, i: number) => {
          const r = render(it);
          return (
            <Box key={it.id ?? i} sx={{ display: "flex", gap: 0.75, alignItems: "flex-start" }}>
              <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: r.color, mt: "6px", flexShrink: 0 }} />
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="body2" sx={{ fontSize: "0.8rem", fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {r.titulo}
                </Typography>
                {r.detalle && (
                  <Typography variant="caption" sx={{ color: "text.secondary", display: "block" }}>{r.detalle}</Typography>
                )}
              </Box>
            </Box>
          );
        })}
        {items.length > 5 && (
          <Typography variant="caption" sx={{ color: "text.secondary" }}>+{items.length - 5} más</Typography>
        )}
      </Stack>
    </Box>
  );

  return (
    <Paper sx={{ p: 2, borderRadius: 2, border: "1px solid", borderColor: "divider" }}>
      <Typography variant="subtitle2" sx={{ mb: 1.25, display: "flex", alignItems: "center", gap: 0.75 }}>
        <FiClock size={16} color={BRAND.primary} /> Hoy y próximos 3 días
      </Typography>
      <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap" }}>
        {seccion(
          "Tareas vencidas",
          vencidas,
          (t: any) => ({ titulo: t.titulo || "Tarea", detalle: fmtFecha(t.fecha_vencimiento || t.fecha), color: "#c62828" }),
          () => navigate("/tareas")
        )}
        {seccion(
          "Tareas para hoy",
          hoy,
          (t: any) => ({ titulo: t.titulo || "Tarea", detalle: t.prioridad ? `Prioridad ${t.prioridad}` : undefined, color: "#ef6c00" }),
          () => navigate("/tareas")
        )}
        {seccion(
          "Tareas próximas",
          proximas,
          (t: any) => ({ titulo: t.titulo || "Tarea", detalle: fmtFecha(t.fecha_vencimiento || t.fecha), color: "#1565c0" }),
          () => navigate("/tareas")
        )}
        {seccion(
          "Facturas vencidas",
          facturasVencidas,
          (f: any) => ({ titulo: f.numero_factura || `Factura #${f.id}`, detalle: fmtFecha(f.fecha_vencimiento), color: "#c62828" }),
          () => navigate("/facturacion")
        )}
        {seccion(
          "Facturas por vencer",
          facturasPorVencer,
          (f: any) => ({ titulo: f.numero_factura || `Factura #${f.id}`, detalle: `${fmtFecha(f.fecha_vencimiento)} · $${Number(f.total || 0).toLocaleString("es-CO")}`, color: "#ef6c00" }),
          () => navigate("/facturacion")
        )}
      </Box>
      {vencidas.length === 0 && hoy.length === 0 && facturasVencidas.length === 0 && (
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, mt: 1 }}>
          <FiCheckCircle size={14} color="#4caf50" />
          <Typography variant="caption" sx={{ color: "#4caf50", fontWeight: 600 }}>Nada vencido ni pendiente para hoy</Typography>
        </Box>
      )}
      {(facturasVencidas.length > 0 || vencidas.length > 0) && (
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, mt: 1 }}>
          <FiAlertTriangle size={14} color="#c62828" />
          <Typography variant="caption" sx={{ color: "#c62828", fontWeight: 600 }}>
            Hay items vencidos que requieren gestión
          </Typography>
        </Box>
      )}
      {facturasPorVencer.length > 0 && (
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, mt: 0.5 }}>
          <FiFileText size={14} color="#ef6c00" />
          <Typography variant="caption" sx={{ color: "text.secondary" }}>
            {facturasPorVencer.length} factura(s) vencen en los próximos 3 días
          </Typography>
          <Chip size="small" label={`$${facturasPorVencer.reduce((a, f) => a + Number(f.total || 0), 0).toLocaleString("es-CO")}`} sx={{ height: 18, fontSize: "0.65rem" }} />
        </Box>
      )}
    </Paper>
  );
}
