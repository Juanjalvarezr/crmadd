import { create } from 'zustand';
import { supabase } from '../services/supabase';
import {
  clientesService,
  proyectosService,
  oportunidadesService,
  tareasService,
  facturasService,
  contratosService,
  transaccionesService,
  briefsService,
  sopsService,
} from '../services/supabase';

interface Notification {
  id: string;
  type: 'success' | 'info' | 'warning' | 'error';
  title: string;
  message: string;
  time: string;
  read: boolean;
}

const TIPOS_NOTIF: Notification['type'][] = ['success', 'info', 'warning', 'error'];

const mapNotifRow = (n: any): Notification => ({
  id: String(n.id),
  type: TIPOS_NOTIF.includes(n.tipo) ? n.tipo : 'info',
  title: n.titulo || '',
  message: n.mensaje || '',
  time: n.created_at
    ? new Date(n.created_at).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    : 'Ahora',
  read: !!n.leida,
});

interface CRMState {
  clientes: any[];
  oportunidades: any[];
  proyectos: any[];
  tareas: any[];
  facturas: any[];
  transacciones: any[];
  contratos: any[];
  briefs: any[];
  sops: any[];
  notifications: Notification[];
  fetchNotifications: () => Promise<void>;
  stats: {
    totalIngresos: number;
    clientesActivos: number;
    tasaConversion: number;
    proyectosActivos: number;
  };
  isLoading: boolean;
  error: string | null;
  bloqueoOperativoActivo: boolean;

  // Acciones
  fetchDashboardData: () => Promise<void>;
  fetchClientes: () => Promise<void>;
  fetchProyectos: () => Promise<void>;
  fetchTareas: () => Promise<void>;
  fetchOportunidades: () => Promise<void>;
  fetchFacturas: () => Promise<void>;
  fetchTransacciones: () => Promise<void>;
  fetchContratos: () => Promise<void>;
  fetchBriefs: () => Promise<void>;
  fetchSops: () => Promise<void>;
  updateStats: () => void;
  setProyectos: (proyectos: any[]) => void;
  addCliente: (cliente: any) => Promise<void>;
  updateCliente: (id: number, data: any) => Promise<void>;
  addNotification: (notif: Omit<Notification, 'id' | 'read' | 'time'>) => void;
  markAsRead: (id: string) => void;
  clearNotifications: () => void;
  checkBloqueoOperativo: (proyecto: any) => boolean;
  addBrief: (brief: any) => Promise<void>;
  addSop: (sop: any) => Promise<void>;
  updateTarea: (id: number, data: any) => Promise<void>;
}

export const useCRMStore = create<CRMState>((set, get) => ({
  clientes: [],
  oportunidades: [],
  proyectos: [],
  tareas: [],
  facturas: [],
  transacciones: [],
  contratos: [],
  briefs: [],
  sops: [],
  notifications: [],
  stats: {
    totalIngresos: 0,
    clientesActivos: 0,
    tasaConversion: 0,
    proyectosActivos: 0,
  },
  isLoading: false,
  error: null,
  bloqueoOperativoActivo: false,

  fetchDashboardData: async () => {
    set({ isLoading: true, error: null });
    try {
      const results = await Promise.allSettled([
        clientesService.getAll().catch(() => []),
        oportunidadesService.getAll().catch(() => []),
        proyectosService.getAll().catch(() => []),
        tareasService.getAll().catch(() => []),
        facturasService.getAll().catch(() => []),
      ]);

      const clientes = results[0].status === 'fulfilled' ? results[0].value : [];
      const oportunidades = results[1].status === 'fulfilled' ? results[1].value : [];
      const proyectos = results[2].status === 'fulfilled' ? results[2].value : [];
      const tareas = results[3].status === 'fulfilled' ? results[3].value : [];
      const facturas = results[4].status === 'fulfilled' ? results[4].value : [];

      const failed = results.filter(r => r.status === 'rejected').length;
      if (failed > 0) {
        set({ error: `No fue posible sincronizar toda la información. Se muestran datos parciales (${failed} fuente(s) fallida).` });
      }

      const totalIngresos = oportunidades.reduce((acc: number, curr: any) => acc + (curr.valor || 0), 0);
      const clientesActivos = clientes.filter((c: any) => c.estado === 'Activo').length;
      const oportunidadesCompletadas = oportunidades.filter((o: any) => o.etapa === 'Cierre' || o.estado === 'Cerrada').length;
      const tasaConversion = oportunidades.length > 0
        ? Math.round((oportunidadesCompletadas / oportunidades.length) * 100 * 10) / 10
        : 0;
      const proyectosActivos = proyectos.filter((p: any) => p.estado === 'en_progreso' || p.estado === 'planificacion').length;

      set({
        clientes,
        oportunidades,
        proyectos,
        tareas,
        facturas,
        stats: {
          totalIngresos,
          clientesActivos,
          tasaConversion,
          proyectosActivos,
        },
        isLoading: false,
      });
    } catch (err: any) {
      set({ error: err.message, isLoading: false });
    }
  },

  fetchClientes: async () => {
    set({ isLoading: true, error: null });
    try {
      const clientes = await clientesService.getAll();
      set({ clientes: clientes || [], isLoading: false });
    } catch (err: any) { set({ error: err.message, isLoading: false }); }
  },

  fetchProyectos: async () => {
    set({ isLoading: true, error: null });
    try {
      const proyectos = await proyectosService.getAll();
      set({ proyectos, isLoading: false });
    } catch (err: any) { set({ error: err.message, isLoading: false }); }
  },

  fetchTareas: async () => {
    set({ isLoading: true, error: null });
    try {
      const tareas = await tareasService.getAll();
      set({ tareas, isLoading: false });
    } catch (err: any) { set({ error: err.message, isLoading: false }); }
  },

  fetchOportunidades: async () => {
    set({ isLoading: true, error: null });
    try {
      const oportunidades = await oportunidadesService.getAll();
      set({ oportunidades, isLoading: false });
    } catch (err: any) { set({ error: err.message, isLoading: false }); }
  },

  fetchFacturas: async () => {
    try {
      const facturas = await facturasService.getAll();
      set({ facturas, isLoading: false });
    } catch (err: any) { set({ error: err.message, isLoading: false }); }
  },

  fetchTransacciones: async () => {
    set({ isLoading: true, error: null });
    try {
      const transacciones = await transaccionesService.getAll();
      set({ transacciones, isLoading: false });
    } catch (err: any) { set({ error: err.message, isLoading: false }); }
  },

  fetchContratos: async () => {
    try {
      const contratos = await contratosService.getAll();
      set({ contratos, isLoading: false });
    } catch (err: any) { set({ error: err.message, isLoading: false }); }
  },

  fetchBriefs: async () => {
    set({ isLoading: true, error: null });
    try {
      const briefs = await briefsService.getAll();
      set({ briefs, isLoading: false });
    } catch (err: any) { set({ error: err.message, isLoading: false }); }
  },

  fetchSops: async () => {
    set({ isLoading: true, error: null });
    try {
      const sops = await sopsService.getAll();
      set({ sops, isLoading: false });
    } catch (err: any) { set({ error: err.message, isLoading: false }); }
  },

  setProyectos: (proyectos: any[]) => set({ proyectos }),
  updateStats: () => {
    const { clientes, oportunidades, proyectos } = get();
    const totalIngresos = oportunidades.reduce((acc: number, curr: any) => acc + (curr.valor || 0), 0);
    const clientesActivos = clientes.filter((c: any) => c.estado === 'Activo').length;
    const oportunidadesCompletadas = oportunidades.filter((o: any) => o.etapa === 'Cierre' || o.estado === 'Cerrada').length;
    const tasaConversion = oportunidades.length > 0
      ? Math.round((oportunidadesCompletadas / oportunidades.length) * 100 * 10) / 10
      : 0;
    const proyectosActivos = proyectos.filter((p: any) => p.estado === 'en_progreso' || p.estado === 'planificacion').length;
    set({ stats: { totalIngresos, clientesActivos, tasaConversion, proyectosActivos } });
  },

  addCliente: async (cliente) => {
    const created = await clientesService.create(cliente);
    if (created) set((state) => ({ clientes: [created, ...state.clientes] }));
  },
  updateCliente: async (id, data) => {
    const updated = await clientesService.update(id, data);
    set((state) => ({
      clientes: state.clientes.map(c => c.id === id ? { ...c, ...updated } : c)
    }));
  },
  fetchNotifications: async () => {
    try {
      const { data, error } = await supabase
        .from('notificaciones')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) { console.error('[notificaciones]', error); return; }
      set({ notifications: (data || []).map(mapNotifRow) });
    } catch (e) {
      console.error('[notificaciones]', e);
    }
  },
  addNotification: (notif) => {
    const local: Notification = {
      ...notif,
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      read: false,
      time: 'Ahora',
    };
    set((state) => ({ notifications: [local, ...state.notifications] }));
    // Persistir en Supabase; si falla (offline/RLS) queda solo local
    (async () => {
      try {
        const { data, error } = await supabase
          .from('notificaciones')
          .insert({ titulo: notif.title, mensaje: notif.message, tipo: notif.type, leida: false })
          .select()
          .single();
        if (error || !data) return;
        set((state) => ({
          notifications: state.notifications.map((n) => (n.id === local.id ? mapNotifRow(data) : n)),
        }));
      } catch { /* offline: queda local */ }
    })();
  },
  markAsRead: (id) => {
    set((state) => ({
      notifications: state.notifications.map(n => n.id === id ? { ...n, read: true } : n),
    }));
    if (!String(id).startsWith('local-')) {
      (async () => {
        try {
          const { error } = await supabase.from('notificaciones').update({ leida: true }).eq('id', id);
          if (error) console.error('[notificaciones]', error);
        } catch { /* offline */ }
      })();
    }
  },
  // "Limpiar" = marcar todas como leídas (no borra historial)
  clearNotifications: () => {
    set((state) => ({
      notifications: state.notifications.map(n => ({ ...n, read: true })),
    }));
    (async () => {
      try {
        const { error } = await supabase.from('notificaciones').update({ leida: true }).eq('leida', false);
        if (error) console.error('[notificaciones]', error);
      } catch { /* offline */ }
    })();
  },
  checkBloqueoOperativo: (proyecto) => {
    const state = get();
    if (!proyecto || proyecto.etapa === 'Cerrada' || proyecto.estado === 'Cerrado') return false;

    const anticipoAprobado = proyecto.anticipo_aprobado || proyecto.anticipo_pagado;
    if (!anticipoAprobado) {
      set({ bloqueoOperativoActivo: true });
      state.addNotification({
        type: 'error',
        title: 'BLOQUEO_OPERATIVO',
        message: `Anticipo 50% no confirmado en proyecto ${proyecto.nombre || proyecto.id}.`,
      });
      return true;
    }

    set({ bloqueoOperativoActivo: false });
    return false;
  },
  addBrief: async (brief) => {
    const created = await briefsService.create(brief);
    if (created) set((state) => ({ briefs: [created, ...state.briefs] }));
  },
  addSop: async (sop) => {
    const created = await sopsService.create(sop);
    if (created) set((state) => ({ sops: [created, ...state.sops] }));
  },
  updateTarea: async (id, data) => {
    const updated = await tareasService.update(id, data);
    set((state) => ({
      tareas: state.tareas.map(t => t.id === id ? { ...t, ...(updated || data) } : t)
    }));
  },
}));
