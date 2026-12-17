// @ts-nocheck
import ConfirmDialog from '../components/ConfirmDialog';
import { globalSnack } from "../components/GlobalSnackbar";
import { useState, useEffect } from "react";
import { CompactStatCard } from "../components/CompactStatCard";
import { VentasIcon } from "../components/StatCard";
import {
  Box, Typography, Paper, Grid, Button, Chip, TextField, InputAdornment, FormControl, InputLabel, Select, MenuItem,
  Dialog, DialogTitle, DialogContent, DialogActions, IconButton, Alert, Slider, CircularProgress, Tooltip, Skeleton, keyframes, ToggleButton, ToggleButtonGroup
} from "@mui/material";

// Animación de pulso con colores de la agencia
const pulseAgency = keyframes`
  0% { opacity: 1; background-color: rgba(233, 30, 99, 0.12); }
  50% { opacity: 0.6; background-color: rgba(156, 39, 176, 0.2); }
  100% { opacity: 1; background-color: rgba(233, 30, 99, 0.12); }
`;

const skeletonAgencyStyle = {
  borderRadius: 2,
  animation: `${pulseAgency} 2s ease-in-out infinite`,
  border: '1px solid rgba(233, 30, 99, 0.05)'
};
import { FiPlus, FiEdit, FiTrash2, FiSearch, FiX, FiRefreshCw, FiTrendingUp, FiMove, FiFileText, FiMessageSquare, FiCopy, FiZap, FiCheckCircle } from "react-icons/fi";
import { cerrarOportunidad, MOTIVOS_PERDIDA } from "../services/cierreService";
import { tareasService, serviciosService, clientesService, oportunidadesService, proyectosService } from "../services/supabase";

import { aiService } from "../services/ai";

import { EmptyState } from "../components/EmptyState";
import { useLocation } from "react-router";
import type { Oportunidad, Cliente } from "../types/crm";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { ErrorState } from "../components/ui";

export function meta() {
  return [
    { title: "Oportunidades | DESEO DIGITAL" },
    { name: "description", content: "Gestión de oportunidades de venta" },
  ];
}

// Colores de etapa con contraste WCAG AA (fondo oscuro + texto blanco)
const ETAPA_STYLES: Record<string, { bg: string; text: string; border: string; chipBg: string; chipText: string }> = {
  "Prospección": { bg: "#f3e5f5", text: "#4a148c", border: "#ce93d8", chipBg: "#7b1fa2", chipText: "#fff" },
  "Propuesta":  { bg: "#e3f2fd", text: "#0d47a1", border: "#90caf9", chipBg: "#1565c0", chipText: "#fff" },
  "Negociación": { bg: "#fff3e0", text: "#e65100", border: "#ffcc80", chipBg: "#ef6c00", chipText: "#fff" },
  "Cierre":     { bg: "#e8f5e9", text: "#1b5e20", border: "#a5d6a7", chipBg: "#2e7d32", chipText: "#fff" },
};

const formatCOP = (value: number) => {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    minimumFractionDigits: 0,
  }).format(value);
};

export default function Ventas() {
  const [oportunidades, setOportunidades] = useState<Oportunidad[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const [serviciosDisponibles, setServiciosDisponibles] = useState<any[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterEstado, setFilterEstado] = useState<string>("");
  const [searchTerm, setSearchTerm] = useState("");
  const [etapaFilter, setEtapaFilter] = useState("all");
  const [presentationMode, setPresentationMode] = useState(false);

  // Escuchar cambio de Modo Presentación
  useEffect(() => {
    const handlePresentationChange = (e: any) => setPresentationMode(e.detail === 'on');
    if (typeof window !== "undefined") {
      if (typeof window !== "undefined") setPresentationMode(localStorage.getItem("presentation_mode") === "true");
      if (typeof window !== "undefined") window.addEventListener("presentation-mode-changed", handlePresentationChange);
    }
    return () => { if (typeof window !== "undefined") window.removeEventListener("presentation-mode-changed", handlePresentationChange); };
  }, []);

  const formatValue = (val: number) => presentationMode ? "••••••" : formatCOP(val);

  // Modal
  const [openModal, setOpenModal] = useState(false);
  const [editingOpp, setEditingOpp] = useState<Oportunidad | null>(null);
  const [saving, setSaving] = useState(false);

  // Estado para Propuesta IA
  const [openPropuestaModal, setOpenPropuestaModal] = useState(false);
  const [propuestaGenerada, setPropuestaGenerada] = useState("");
  const [resumenWhatsApp, setResumenWhatsApp] = useState("");
  const [loadingPropuesta, setLoadingPropuesta] = useState(false);

  const [formData, setFormData] = useState({
    nombre: "",
    cliente_nombre: "",
    valor: 0,
    etapa: "Prospección" as "Prospección" | "Propuesta" | "Negociación" | "Cierre",
    probabilidad: 25,
    servicios_interes: [] as string[],
  });

    const location = useLocation();

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('action') === 'new') {
      handleOpenModal();
    }
  }, [location]);
    
  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [opps, clis, servs] = await Promise.all([
        oportunidadesService.getAll(),
        clientesService.getAll(),
        serviciosService.getAll()
      ]);
      setOportunidades(opps as Oportunidad[]);
      setClientes(clis);
      setServiciosDisponibles(servs);
    } catch (err: any) {
      setError("Error al cargar datos: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  const filtered = oportunidades.filter(o => {
    const matchSearch = o.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
                        o.cliente_nombre.toLowerCase().includes(searchTerm.toLowerCase());
    const matchEtapa = etapaFilter === "all" || o.etapa === etapaFilter;
    return matchSearch && matchEtapa;
  });

  const totalValor = filtered.reduce((acc, o) => acc + (o.valor || 0), 0);
  const avgProb = filtered.length > 0
    ? Math.round(filtered.reduce((acc, o) => acc + (o.probabilidad || 0), 0) / filtered.length)
    : 0;
  const enCierre = filtered.filter(o => o.etapa === "Cierre").length;

  const onDragEnd = async (result: any) => {
    if (!result.destination) return;
    const { source, destination, draggableId } = result;
    if (source.droppableId === destination.droppableId) return;

    // Optimistic update
    const oppId = parseInt(draggableId);
    const newEtapa = destination.droppableId as Oportunidad["etapa"];
    const oppObj = oportunidades.find(o => o.id === oppId);
    if (!oppObj) return;
    
    setOportunidades(prev => prev.map(o => o.id === oppId ? { ...o, etapa: newEtapa } : o));

    try {
      await oportunidadesService.update(oppId, { etapa: newEtapa });
      
      // LOGICA DE AUTOMATIZACION: Si pasa a Cierre, disparar trigger
      if (newEtapa === "Cierre") {
        if (oppObj) {
          // 1. Notificación de éxito (usando el store global)
          globalSnack.show(
            `Venta cerrada: "${oppObj.nombre}" para ${oppObj.cliente_nombre}`,
            'success',
            '¡Nueva Venta Cerrada! 🎉'
          );
          
          // 2. CREACIÓN AUTOMÁTICA DE PROYECTO CON SALVAGUARDA DE DUPLICADOS (Nivel Agencia Pro)
          const proyectosExistentes = await proyectosService.getAll();
          const proyectoDuplicado = proyectosExistentes.find(
            p => Number(p.oportunidadId) === Number(oppObj.id)
          );

          if (proyectoDuplicado) {
                        globalSnack.show(
              `El proyecto para "${oppObj.nombre}" ya había sido creado anteriormente.`,
              'info',
              'Proyecto ya registrado 📁'
            );
          } else {
            await proyectosService.create({
              nombre: oppObj.nombre,
              descripcion: `Venta cerrada: ${oppObj.nombre}.`,
              clienteId: oppObj.cliente_id,
              clienteNombre: oppObj.cliente_nombre,
              oportunidadId: oppObj.id,
              presupuesto: oppObj.valor,
              estado: 'planificacion',
              prioridad: 'media',
              fechaInicio: new Date().toISOString().split('T')[0],
              // Heredar servicios de la oportunidad
              servicios: (oppObj.servicios_interes && oppObj.servicios_interes.length > 0) 
                ? [...oppObj.servicios_interes] 
                : ['Servicio General'],
              progreso: 0,
              faseAdministrativa: 'onboarding',
              onboardingChecklist: { anticipo_50: true, analisis_presencia: false, solicitud_accesos: false },
              tareas: []
            });

            // 3. Crear Tarea Automática para Onboarding
            const mañana = new Date();
            mañana.setDate(mañana.getDate() + 1);
            
            await tareasService.create({
              titulo: `Onboarding: ${oppObj.cliente_nombre}`,
              descripcion: `Venta cerrada automáticamente ("${oppObj.nombre}"). Iniciar proceso de onboarding con el cliente.`,
              fecha: mañana.toISOString().split('T')[0],
              prioridad: 'Alta',
              estado: 'Pendiente',
              tipo: 'Tarea'
            });

            // 4. Tarea automática para Jessica López si incluye Reels
            if (oppObj.servicios_interes?.includes("Reels")) {
              await tareasService.create({
                titulo: `🎬 Coordinar Reels: ${oppObj.cliente_nombre}`,
                descripcion: `Jessica, el nuevo proyecto "${oppObj.nombre}" incluye Reels. Por favor, inicia la planeación de contenido y solicita los clips necesarios.`,
                fecha: mañana.toISOString().split('T')[0],
                prioridad: 'Media',
                estado: 'Pendiente',
                tipo: 'Tarea',
                cliente_id: oppObj.cliente_id || undefined
              });
            }
          }
        }
      }

      // Reload para asegurar sincronización con DB
      const data = await oportunidadesService.getAll();
      setOportunidades(data as Oportunidad[]);
    } catch (err: any) {
      loadData(); // Revertir en caso de error
      globalSnack.show("Error al mover tarjeta: " + err.message, "error");
    }
  };

  const handleGenerarPropuestaAI = async (opp: Oportunidad) => {
    setLoadingPropuesta(true);
    setOpenPropuestaModal(true);
    try {
      const propuesta = await aiService.generarPropuesta({
        clienteNombre: opp.cliente_nombre,
        clienteEmpresa: opp.cliente_nombre, // Por ahora usamos el mismo
        servicios: opp.servicios_interes || ["Servicios Digitales 360"],
        notasAdicionales: `Valor: ${formatCOP(opp.valor)}. Etapa: ${opp.etapa}`
      });
      setPropuestaGenerada(propuesta);
      
      const whatsapp = await aiService.prepararPropuestaWhatsApp(propuesta);
      setResumenWhatsApp(whatsapp);
    } catch (err) { // Usar el Snackbar global
      globalSnack.show("Error al generar propuesta", "error");
    } finally {
      setLoadingPropuesta(false);
    }
  };

  const handleOpenModal = () => {
    setEditingOpp(null);
    setFormData({ 
      nombre: "", cliente_nombre: "", valor: 0, 
      etapa: "Prospección", probabilidad: 25, servicios_interes: [] 
    });
    setOpenModal(true);
  };

  const handleEdit = (opp: Oportunidad) => {
    setEditingOpp(opp);
    setFormData({
      nombre: opp.nombre,
      cliente_nombre: opp.cliente_nombre,
      valor: opp.valor,
      etapa: opp.etapa,
      probabilidad: opp.probabilidad,
      servicios_interes: opp.servicios_interes || [],
    });
    setOpenModal(true);
  };

  // ---- Cierre de oportunidad (ganado/perdido + feedback) ----
  const [cierreOpp, setCierreOpp] = useState<Oportunidad | null>(null);
  const [cierreResultado, setCierreResultado] = useState<'ganado' | 'perdido'>('ganado');
  const [cierreMotivo, setCierreMotivo] = useState('Precio');
  const [cierreNotas, setCierreNotas] = useState('');
  const [cierreNombre, setCierreNombre] = useState('');
  const [cierreBusy, setCierreBusy] = useState(false);

  const abrirCierre = (opp: Oportunidad) => {
    setCierreOpp(opp);
    setCierreResultado('ganado');
    setCierreMotivo('Precio');
    setCierreNotas('');
    setCierreNombre(opp.nombre || '');
  };

  const handleCerrar = async () => {
    if (!cierreOpp) return;
    if (cierreResultado === 'perdido' && !cierreMotivo) {
      globalSnack.show('Elegí el motivo de la pérdida', 'warning');
      return;
    }
    setCierreBusy(true);
    try {
      const res = await cerrarOportunidad(cierreOpp, {
        resultado: cierreResultado,
        motivo: cierreResultado === 'perdido' ? cierreMotivo : undefined,
        notas: cierreNotas.trim(),
        nombreProyecto: cierreNombre.trim(),
      });
      if (!res.ok) throw new Error('No se pudo cerrar');
      globalSnack.show(
        cierreResultado === 'ganado'
          ? `Ganado · Proyecto creado: ${res.proyecto}`
          : `Perdido · motivo: ${cierreMotivo}`,
        cierreResultado === 'ganado' ? 'success' : 'warning'
      );
      await load();
      setCierreOpp(null);
    } catch (error: any) {
      globalSnack.show(error.message || 'Error al cerrar', 'error');
    } finally {
      setCierreBusy(false);
    }
  };

  const handleSave = async () => {
    if (!formData.nombre || !formData.cliente_nombre || formData.cliente_nombre === "__otro__") {
      globalSnack.show("Debes asignar un cliente real a la oportunidad.", "error");
      return;
    }

    if (formData.valor <= 0) {
      globalSnack.show("Asigna un valor estimado para proyectar tus ingresos.", "warning");
    }

    if ((formData.etapa === "Negociación" || formData.etapa === "Cierre") && formData.valor <= 0) {
      globalSnack.show("Se requiere un valor mayor a 0 para esta etapa.", "error");
      return;
    }

    setSaving(true);
    try {
      const matchedCliente = clientes.find((c) => c.nombre.toLowerCase() === formData.cliente_nombre.toLowerCase());
      const payload = {
        nombre: formData.nombre,
        cliente_id: matchedCliente ? matchedCliente.id : undefined,
        cliente_nombre: formData.cliente_nombre,
        valor: formData.valor,
        etapa: formData.etapa,
        probabilidad: Math.max(0, Math.min(100, formData.probabilidad)),
        servicios_interes: formData.servicios_interes,
        estado: "Abierta",
      };
      if (editingOpp) {
        await oportunidadesService.update(editingOpp.id, payload);
        globalSnack.show("Oportunidad actualizada ✓", "success");
      } else {
        await oportunidadesService.create(payload);
        globalSnack.show("Oportunidad creada ✓", "success");
      }
      await loadData();
      setOpenModal(false);
    } catch (err: any) {
      globalSnack.show("Error al guardar: " + err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (item: any) => setDeleteTarget(item);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await oportunidadesService.delete(deleteTarget.id);
      await loadData();
      globalSnack.show("Oportunidad eliminada", "success");
    } catch (err: any) {
      globalSnack.show(err.message || "Error al eliminar", "error");
    } finally {
      setDeleteTarget(null);
    }
  };

  return (
    <Box sx={{ p: { xs: 1, sm: 1.5, md: 2 } }}>
      {/* Header compacto */}
      <Paper sx={{ p: { xs: 1.5, sm: 2 }, mb: { xs: 1, sm: 1.5 }, background: "linear-gradient(135deg, #fce4ec 0%, #fff8e1 100%)", borderLeft: "4px solid #E91E63" }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 0.5, flexWrap: "wrap" }}>
          <FiTrendingUp size={18} color="#E91E63" />
          <Typography variant="h6" sx={{ color: "#C2185B", flex: 1, fontSize: { xs: '1rem', sm: '1.1rem' } }}>
            Pipeline de Oportunidades
          </Typography>
          <Button size="small" startIcon={<FiRefreshCw size={14} />} onClick={loadData} disabled={loading}>
            {loading ? "..." : "Recargar"}
          </Button>
        </Box>
        <Typography variant="caption" color="text.secondary">
          Gestiona y avanza tus oportunidades de negocio a través del embudo de ventas.
        </Typography>
      </Paper>

      {/* KPIs */}
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: { xs: 0.5, sm: 0.75 }, mb: { xs: 0.75, sm: 1 } }}>
        {[
          { title: "Oportunidades", value: loading ? "..." : filtered.length, subtitle: "En pipeline", color: "primary" },
          { title: "Valor Potencial", value: loading ? "..." : formatValue(totalValor), subtitle: "Ingresos esperados", color: "success" },
          { title: "Prob. Promedio", value: loading ? "..." : `${avgProb}%`, subtitle: "De conversión", color: "warning" },
          { title: "En Cierre", value: loading ? "..." : enCierre, subtitle: "Listas para cerrar", color: "info" },
        ].map((kpi) => (
          <Box key={kpi.title} sx={{ flex: { xs: "50%", sm: "48%", md: "23%" }, minWidth: 0 }}>
            <CompactStatCard title={kpi.title} value={kpi.value} subtitle={kpi.subtitle} icon={<VentasIcon />} color={kpi.color as any} />
          </Box>
        ))}
      </Box>

      {/* Tabla */}
      <Paper sx={{ p: { xs: 1.5, sm: 2 } }}>
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: { xs: 1, sm: 1.5 }, flexWrap: "wrap", gap: 1 }}>
          <Typography variant="h6" sx={{ fontSize: { xs: '1rem', sm: '1.1rem' } }}>Lista ({filtered.length})</Typography>
          <Button size="small" variant="contained" startIcon={<FiPlus size={16} />} onClick={handleOpenModal}>
            Nueva Oportunidad
          </Button>
        </Box>

        <Box sx={{ display: "flex", gap: 1, mb: { xs: 1, sm: 1.5 }, flexDirection: { xs: "column", md: "row" } }}>
          <TextField
            size="small"
            fullWidth
            placeholder="Buscar por nombre o cliente..."
            value={searchTerm}
            onChange={(e: any) => setSearchTerm(e.target.value)}
            InputProps={{ startAdornment: <InputAdornment position="start"><FiSearch size={16} /></InputAdornment> }}
          />
          <FormControl size="small" sx={{ minWidth: { xs: '100%', md: 200 } }}>
            <InputLabel>Etapa</InputLabel>
            <Select value={etapaFilter} label="Etapa" onChange={(e: any) => setEtapaFilter(e.target.value)}>
              <MenuItem value="all">Todas</MenuItem>
              <MenuItem value="Prospección">Prospección</MenuItem>
              <MenuItem value="Propuesta">Propuesta</MenuItem>
              <MenuItem value="Negociación">Negociación</MenuItem>
              <MenuItem value="Cierre">Cierre</MenuItem>
            </Select>
          </FormControl>
        </Box>

        {/* Pipeline: cantidad y valor por etapa + forecast */}
        <Paper variant="outlined" sx={{ p: 1, mb: 1.5 }}>
          <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', alignItems: 'center' }}>
            {["Prospección", "Propuesta", "Negociación", "Cierre"].map((col) => {
              const items = filtered.filter(o => o.etapa === col);
              const total = items.reduce((a, b) => a + (Number(b.valor) || 0), 0);
              return (
                <Chip
                  key={col}
                  size="small"
                  label={`${col}: ${items.length} · ${formatValue(total)}`}
                  sx={{ bgcolor: ETAPA_STYLES[col]?.chipBg || '#e91e63', color: ETAPA_STYLES[col]?.chipText || '#fff', fontWeight: 700 }}
                />
              );
            })}
            <Chip
              size="small"
              label={`Forecast: ${formatValue(filtered.reduce((a, b) => a + (Number(b.valor) || 0) * (Number(b.probabilidad) || 0) / 100, 0))}`}
              sx={{ bgcolor: 'rgba(25,118,210,0.12)', color: '#1976d2', fontWeight: 700 }}
            />
          </Box>
        </Paper>

        {error && <ErrorState title="No se pudieron cargar las ventas" message={error} />}

        {loading ? (
          <Box sx={{ display: 'flex', gap: 2, overflowX: 'auto', pb: 2 }}>
            {["Prospección", "Propuesta", "Negociación", "Cierre"].map((col) => (
              <Paper 
                key={col} 
                sx={{ 
                  minWidth: 300, 
                  flex: 1, 
                  p: 2, 
                  bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.02)' : '#f8f9fa',
                  borderRadius: 3,
                  border: '1px solid',
                  borderColor: 'divider'
                }}
              >
                <Skeleton variant="text" width="60%" height={32} sx={{ ...skeletonAgencyStyle, mb: 1 }} />
                <Skeleton variant="text" width="40%" height={24} sx={{ ...skeletonAgencyStyle, mb: 2 }} />
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {[1, 2].map((j) => (
                    <Paper 
                      key={j} 
                      sx={{ 
                        p: 2, 
                        borderRadius: 2, 
                        border: '1px solid rgba(255,255,255,0.05)',
                        bgcolor: (theme) => theme.palette.mode === 'dark' ? '#12131a' : '#fff'
                      }}
                    >
                      <Skeleton variant="text" width="80%" height={24} sx={skeletonAgencyStyle} />
                      <Skeleton variant="text" width="50%" height={20} sx={{ ...skeletonAgencyStyle, mb: 2 }} />
                      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                        <Skeleton variant="rounded" width={80} height={20} sx={skeletonAgencyStyle} />
                        <Skeleton variant="circular" width={24} height={24} sx={skeletonAgencyStyle} />
                      </Box>
                    </Paper>
                  ))}
                </Box>
              </Paper>
            ))}
          </Box>
        ) : filtered.length > 0 ? (
          <DragDropContext onDragEnd={onDragEnd}>
            <Box sx={{ display: 'flex', gap: 2, overflowX: 'auto', pb: 2, minHeight: 400 }}>
              {["Prospección", "Propuesta", "Negociación", "Cierre"].map(col => {
                const oppsCol = filtered.filter(o => o.etapa === col);
                const sumValor = oppsCol.reduce((a, b) => a + b.valor, 0);
                
                return (
                  <Paper key={col} sx={{ minWidth: 300, flex: 1, p: 2, bgcolor: ETAPA_STYLES[col]?.bg || "#f5f5f5", borderTop: `4px solid ${ETAPA_STYLES[col]?.border || '#e91e63'}` }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                      <Typography variant="subtitle1" sx={{ fontWeight: "bold", color: "text.primary" }}>{col}</Typography>
                      <Chip label={oppsCol.length} size="small" sx={{ bgcolor: ETAPA_STYLES[col]?.chipBg || "#e91e63", color: ETAPA_STYLES[col]?.chipText || "#fff", fontWeight: "bold" }} />
                    </Box>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 2, fontWeight: 'bold' }}>
                      {formatValue(sumValor)}
                    </Typography>
                    
                    <Droppable droppableId={col}>
                      {(provided, snapshot) => (
                        <Box 
                          ref={provided.innerRef} 
                          {...provided.droppableProps}
                          sx={{ 
                            minHeight: 200, 
                            bgcolor: snapshot.isDraggingOver ? 'rgba(0,0,0,0.05)' : 'transparent', 
                            transition: 'background-color 0.2s', 
                            borderRadius: 1 
                          }}
                        >
                          {oppsCol.map((opp, index) => (
                            <Draggable key={opp.id} draggableId={opp.id.toString()} index={index}>
                              {(provided, snapshot) => (
                                <Box
                                  ref={provided.innerRef}
                                  {...provided.draggableProps}
                                  sx={{ mb: 2 }}
                                >
                                  <Paper
                                    elevation={snapshot.isDragging ? 4 : 1}
                                    sx={{ 
                                      p: 2, 
                                      borderRadius: 2,
                                      transition: 'all 0.2s',
                                      transform: snapshot.isDragging ? 'scale(1.02)' : 'none',
                                      borderLeft: `4px solid ${ETAPA_STYLES[opp.etapa]?.border || '#e91e63'}`,
                                    }}
                                  >
                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                      <Box>
                                        <Typography variant="subtitle2" sx={{ fontWeight: "bold" }}>{opp.nombre}</Typography>
                                        <Typography variant="body2" color="text.secondary" noWrap sx={{ mb: 1 }}>{opp.cliente_nombre}</Typography>
                                      </Box>
                                      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
                                        <Tooltip title="Generar Propuesta IA">
                                          <IconButton size="small" aria-label="Acción" onClick={() => handleGenerarPropuestaAI(opp)} sx={{ color: '#daa520' }}>
                                            <FiZap size={16} />
                                          </IconButton>
                                        </Tooltip>
                                        <Box 
                                          {...provided.dragHandleProps} 
                                          sx={{ 
                                            cursor: 'grab', 
                                            color: 'text.disabled',
                                            '&:active': { cursor: 'grabbing', color: 'primary.main' }
                                          }}
                                        >
                                          <FiMove size={18} />
                                        </Box>
                                      </Box>
                                    </Box>
                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                                      <Typography variant="body2" sx={{ fontWeight: "bold", color: "success.main" }}>{formatValue(opp.valor)}</Typography>
                                      <Chip label={`${opp.probabilidad}%`} size="small" color={opp.probabilidad >= 75 ? 'success' : opp.probabilidad >= 40 ? 'warning' : 'error'} sx={{ height: 20, fontSize: '0.65rem' }} />
                                    </Box>
                                    <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 0.5, borderTop: '1px solid #eee', pt: 1, flexWrap: 'wrap' }}>
                                      <IconButton size="small" aria-label="Cerrar" onClick={() => abrirCierre(opp)} sx={{ color: '#2e7d32' }}><FiCheckCircle size={14}/></IconButton>
                                      <IconButton size="small" aria-label="Acción" onClick={() => handleEdit(opp)} sx={{ color: 'text.secondary' }}><FiEdit size={14}/></IconButton>
                                      <IconButton size="small" aria-label="Acción" onClick={() => handleDelete(opp)} color="error"><FiTrash2 size={14}/></IconButton>
                                      <IconButton size="small" aria-label="Acción" onClick={() => handleGenerarPropuestaAI(opp)} sx={{ color: '#daa520' }}><FiZap size={14}/></IconButton>
                                      <IconButton size="small" aria-label="Acción" onClick={() => setOpenPropuestaModal(true)} sx={{ color: '#1976d2' }}><FiFileText size={14}/></IconButton>
                                    </Box>
                                  </Paper>
                                </Box>
                              )}
                            </Draggable>
                          ))}
                          {provided.placeholder}
                        </Box>
                      )}
                    </Droppable>
                  </Paper>
                );
              })}
            </Box>
          </DragDropContext>
        ) : null}

        {!loading && !error && filtered.length === 0 && (
          <Box sx={{ mt: 2 }}>
            <EmptyState
              title="No hay oportunidades"
              description={searchTerm ? `No hay resultados para "${searchTerm}".` : "Tu pipeline de ventas está vacío. Comienza creando tu primera oportunidad de negocio."}
              icon={<FiTrendingUp size={40} />}
              actionLabel="Nueva Oportunidad"
              onAction={handleOpenModal}
              color="#E91E63"
            />
          </Box>
        )}
      </Paper>

      {/* Modal */}
      <Dialog open={openModal} onClose={() => setOpenModal(false)} maxWidth="sm" fullWidth>
        <DialogTitle>
          <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            {editingOpp ? "✏️ Editar Oportunidad" : "➕ Nueva Oportunidad"}
            <IconButton onClick={() => setOpenModal(false)} size="small"><FiX /></IconButton>
          </Box>
        </DialogTitle>
        <DialogContent>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2, mt: 2 }}>
            <TextField label="Nombre de la oportunidad *" fullWidth value={formData.nombre}
              onChange={(e: any) => setFormData({ ...formData, nombre: e.target.value })} />
            <FormControl fullWidth>
              <InputLabel>Cliente *</InputLabel>
              <Select value={formData.cliente_nombre} label="Cliente *"
                onChange={(e: any) => setFormData({ ...formData, cliente_nombre: e.target.value })}>
                {clientes.map(c => <MenuItem key={c.id} value={c.nombre}>{c.nombre}</MenuItem>)}
                <MenuItem value="__otro__"><em>+ Otro (escribir nombre)</em></MenuItem>
              </Select>
            </FormControl>
            {(formData.cliente_nombre === "__otro__" || !clientes.find(c => c.nombre === formData.cliente_nombre)) && (
              <TextField label="Nombre del cliente *" fullWidth value={formData.cliente_nombre === "__otro__" ? "" : formData.cliente_nombre}
                onChange={(e: any) => setFormData({ ...formData, cliente_nombre: e.target.value })}
                placeholder="Escribe el nombre del cliente" />
            )}
            
            <FormControl fullWidth>
              <InputLabel>Servicios de Interés</InputLabel>
              <Select
                multiple
                value={formData.servicios_interes}
                label="Servicios de Interés"
                onChange={(e: any) => setFormData({ ...formData, servicios_interes: typeof e.target.value === 'string' ? e.target.value.split(',') : e.target.value })}
                renderValue={(selected: any) => (
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                    {selected.map((value: any) => (
                      <Chip key={value} label={value} size="small" />
                    ))}
                  </Box>
                )}
              >
                {serviciosDisponibles.map((s) => (
                  <MenuItem key={s.id} value={s.nombre}>{s.nombre}</MenuItem>
                ))}
              </Select>
            </FormControl>

            <TextField label="Valor (COP) *" type="number" fullWidth value={formData.valor || ""}
              onChange={(e: any) => setFormData({ ...formData, valor: Number(e.target.value) })} />
            <FormControl fullWidth>
              <InputLabel>Etapa</InputLabel>
              <Select value={formData.etapa} label="Etapa"
                onChange={(e: any) => setFormData({ ...formData, etapa: e.target.value as typeof formData.etapa })}>
                <MenuItem value="Prospección">🔍 Prospección</MenuItem>
                <MenuItem value="Propuesta">📄 Propuesta</MenuItem>
                <MenuItem value="Negociación">🤝 Negociación</MenuItem>
                <MenuItem value="Cierre">✅ Cierre</MenuItem>
              </Select>
            </FormControl>
            <Box>
              <Typography variant="body2" gutterBottom>Probabilidad de cierre: <strong>{formData.probabilidad}%</strong></Typography>
              <Slider value={formData.probabilidad} onChange={(_: any, v: any) => setFormData({ ...formData, probabilidad: v as number })}
                min={0} max={100} step={5} marks valueLabelDisplay="auto"
                sx={{ color: "#E91E63" }} />
            </Box>
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button onClick={() => setOpenModal(false)} variant="outlined" disabled={saving}>Cancelar</Button>
          <Button onClick={handleSave} variant="contained" disabled={saving}
            startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <FiPlus />}>
            {saving ? "Guardando..." : (editingOpp ? "Guardar Cambios" : "Crear Oportunidad")}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Modal de Propuesta Generada */}
      <Dialog open={openPropuestaModal} onClose={() => setOpenPropuestaModal(false)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', bgcolor: '#fce4ec' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <FiZap color="#E91E63" />
            <Typography variant="h6" sx={{ fontWeight: 'bold', color: '#C2185B' }}>Propuesta Estratégica IA</Typography>
          </Box>
          <IconButton onClick={() => setOpenPropuestaModal(false)} size="small"><FiX /></IconButton>
        </DialogTitle>
        <DialogContent dividers>
          {loadingPropuesta ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', py: 8, gap: 2 }}>
              <CircularProgress color="secondary" />
              <Typography variant="body1">La IA está diseñando la estrategia de cierre...</Typography>
            </Box>
          ) : (
            <Grid container spacing={{ xs: 1, sm: 2 }}>
              <Grid item xs={6} md={7}>
                <Typography variant="subtitle2" gutterBottom color="primary" sx={{ fontWeight: 'bold' }}>📄 Documento de Propuesta (Markdown)</Typography>
                <Paper variant="outlined" sx={{ p: 2, bgcolor: "background.paper", maxHeight: 400, overflowY: 'auto' }}>
                  <Typography variant="body2" component="pre" sx={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit' }}>
                    {propuestaGenerada}
                  </Typography>
                </Paper>
                <Button 
                  startIcon={<FiCopy />} 
                  fullWidth 
                  variant="text" 
                  sx={{ mt: 1 }}
                  onClick={() => { // Usar el Snackbar global
                    if (typeof navigator !== "undefined" && navigator.clipboard) if (typeof navigator !== "undefined" && navigator.clipboard) navigator.clipboard.writeText(propuestaGenerada);
                    globalSnack.show("Propuesta copiada al portapapeles", "success");
                  }}
                >
                  Copiar Propuesta Completa
                </Button>
              </Grid>
              <Grid item xs={6} md={5}>
                <Typography variant="subtitle2" gutterBottom color="success.main" sx={{ fontWeight: 'bold' }}>💬 Resumen para WhatsApp</Typography>
                <Paper variant="outlined" sx={{ p: 2, bgcolor: '#e8f5e9', border: '1px solid #4caf50' }}>
                  <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
                    {resumenWhatsApp}
                  </Typography>
                </Paper>
                <Button 
                  startIcon={<FiMessageSquare />} 
                  fullWidth 
                  variant="contained" 
                  color="success"
                  sx={{ mt: 2 }}
                  onClick={() => {
                    const telefono = import.meta.env.VITE_WHATSAPP_NUMBER || "+573000000000";
                    const texto = encodeURIComponent(resumenWhatsApp || `Hola, queremos cerrar la oportunidad: ${propuestaGenerada}`);
                    if (typeof window !== "undefined") window.open(`https://wa.me/${telefono.replace(/[^\d]/g, '')}?text=${texto}`, '_blank');
                  }}
                >
                  Enviar por WhatsApp
                </Button>
              </Grid>
            </Grid>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!cierreOpp} onClose={() => !cierreBusy && setCierreOpp(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontSize: '1rem', pb: 0.5 }}>Cerrar: {cierreOpp?.nombre}</DialogTitle>
        <DialogContent sx={{ pt: 0.5 }}>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>Resultado</Typography>
          <ToggleButtonGroup size="small" exclusive fullWidth value={cierreResultado} onChange={(_, v) => v && setCierreResultado(v)}>
            <ToggleButton value="ganado" sx={{ color: '#2e7d32' }}>Ganado</ToggleButton>
            <ToggleButton value="perdido" sx={{ color: '#c62828' }}>Perdido</ToggleButton>
          </ToggleButtonGroup>

          {cierreResultado === 'ganado' ? (
            <TextField
              label="Nombre del proyecto a crear"
              size="small"
              fullWidth
              sx={{ mt: 1.5 }}
              value={cierreNombre}
              onChange={(e) => setCierreNombre(e.target.value)}
            />
          ) : (
            <>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5, mb: 0.5 }}>Motivo de la pérdida</Typography>
              <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                {MOTIVOS_PERDIDA.map((m) => (
                  <Chip
                    key={m}
                    size="small"
                    label={m}
                    onClick={() => setCierreMotivo(m)}
                    sx={{
                      bgcolor: cierreMotivo === m ? '#c62828' : 'rgba(198,40,40,0.08)',
                      color: cierreMotivo === m ? '#fff' : '#c62828',
                      fontWeight: 700,
                    }}
                  />
                ))}
              </Box>
            </>
          )}

          <TextField
            label="Notas"
            size="small"
            fullWidth
            multiline
            minRows={2}
            sx={{ mt: 1.5 }}
            value={cierreNotas}
            onChange={(e) => setCierreNotas(e.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCierreOpp(null)} disabled={cierreBusy} size="small">Cancelar</Button>
          <Button onClick={handleCerrar} disabled={cierreBusy} size="small" variant="contained" color={cierreResultado === 'ganado' ? 'success' : 'error'}>
            {cierreBusy ? 'Guardando…' : cierreResultado === 'ganado' ? 'Ganado · Crear proyecto' : 'Perdido'}
          </Button>
        </DialogActions>
      </Dialog>
    <ConfirmDialog
      open={!!deleteTarget}
      mensaje={`¿Eliminar la oportunidad "${deleteTarget?.nombre || ''}"? Esta acción no se puede deshacer.`}
      onConfirm={confirmDelete}
      onCancel={() => setDeleteTarget(null)}
    />

    </Box>
  );
}