// @ts-nocheck
import ConfirmDialog from '../components/ConfirmDialog';
import { useState, useEffect, useCallback } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import Grid from "@mui/material/Grid";
import { STATUS } from "../theme";
import { 
  Box, Typography, Paper, Button, TextField, FormControl, InputLabel, Select, MenuItem, Tabs, Tab,
  Dialog, DialogTitle, DialogContent, DialogActions, IconButton, Alert, CircularProgress,
  Card, CardContent, CardActions, Chip, List, ListItem, ListItemText, ListItemIcon, Stack,
  ListItemSecondaryAction, Divider, LinearProgress, Tooltip, Checkbox, FormControlLabel, InputAdornment
} from "@mui/material";
import {
  Folder, Edit2, Trash2, Calendar, Users, CheckCircle,
  Play, Pause, X, Eye, ExternalLink, FileText, Layout, 
  Video, Camera, Zap, Award, FileCheck, Share2, Mail, Send,
  Plus, Circle
} from "lucide-react";
import { FiFileText, FiRefreshCw, FiPlus, FiDownload, FiEye } from "react-icons/fi";
import { format, formatDistanceToNow } from "date-fns";
import { es } from "date-fns/locale";
import { emailService, subagentesService as equipoService, logsService, proyectosService, tareasService } from "../services/supabase";
import { documentosService, facturasService } from "../services/supabase";
import type { Proyecto, TareaProyecto, RecursoProyecto, PlanItem } from "../types/crm";
import { aiService } from "../services/ai";
import { useCRMStore } from "../store/useCRMStore";
import { useExportCsv } from "../utils/exportCsv";
import { globalSnack } from "../components/GlobalSnackbar";
import { EmptyState } from "../components/EmptyState";
import { SkeletonList } from "../components/SkeletonList";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { ErrorState } from "../components/ui";

// Esquema de validación con Zod
const proyectoSchema = z.object({
  nombre: z.string().min(3, "El nombre debe tener al menos 3 caracteres"),
  descripcion: z.string().min(10, "La descripción debe ser más detallada"),
  clienteId: z.union([z.string(), z.number()]).transform(val => String(val)),
  servicios: z.array(z.string()).min(1, "Selecciona al menos un servicio"),
  estado: z.enum(["planificacion", "en_progreso", "pausado", "completado", "cancelado"]),
  prioridad: z.enum(["baja", "media", "alta", "urgente"]),
  fechaInicio: z.string().min(1, "Fecha requerida"),
  fechaFin: z.string().min(1, "Fecha requerida"),
  presupuesto: z.number().min(0, "El presupuesto no puede ser negativo")
});

export function meta() {
  return [
    { title: "Proyectos | CRM DESEO DIGITAL" },
    { name: "description", content: "Gestión de proyectos por cliente" },
  ];
}

export default function Proyectos() {
  const proyectos = useCRMStore((s) => s.proyectos);
  const clientes = useCRMStore((s) => s.clientes);
  const tareas = useCRMStore((s) => s.tareas);
  const fetchClientes = useCRMStore((s) => s.fetchClientes);
  const fetchProyectos = useCRMStore((s) => s.fetchProyectos);
  const fetchTareas = useCRMStore((s) => s.fetchTareas);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [filterEstado, setFilterEstado] = useState<string>("");
  const [activeTab, setActiveTab] = useState("activos");
  const [viewMode, setViewMode] = useState<"grid" | "kanban">("grid");
  const [openProyectoModal, setOpenProyectoModal] = useState(false);
  const [editingProyecto, setEditingProyecto] = useState<Proyecto | null>(null);
  const [selectedProyecto, setSelectedProyecto] = useState<Proyecto | null>(null);
  const [activeProjectTab, setActiveProjectTab] = useState(0);
  const [generatingPlan, setGeneratingPlan] = useState(false);
  const [relatedDocs, setRelatedDocs] = useState<any[]>([]);
  const [relatedFacturas, setRelatedFacturas] = useState<any[]>([]);
  const [loadingRelated, setLoadingRelated] = useState(false);
  const [documentoUrl, setDocumentoUrl] = useState<string | null>(null);

  // --- Generación de documentos ---

  // Simulación de rol (En el futuro esto vendrá de tu sistema de Auth/Supabase)
  const [isAdmin] = useState(true);

  // Estados para Recursos
  const [nuevoRecursoNombre, setNuevoRecursoNombre] = useState("");
  const [nuevoRecursoUrl, setNuevoRecursoUrl] = useState("");
  
  // Estados de filtros
  const [filtroCliente, setFiltroCliente] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("");
  const [filtroPrioridad, setFiltroPrioridad] = useState("");
  
  // Estados para Vista Previa de Email
  const [openPreviewEmailModal, setOpenPreviewEmailModal] = useState(false);
  const [previewEmailContent, setPreviewEmailContent] = useState<{asunto: string, cuerpo: string} | null>(null);
  const [sendingEmail, setSendingEmail] = useState(false);
  const { register, handleSubmit, reset, setValue, watch, formState: { errors } } = useForm({
    resolver: zodResolver(proyectoSchema),
    defaultValues: {
      nombre: "",
      descripcion: "",
      clienteId: "",
      servicios: [] as string[],
      estado: "planificacion" as Proyecto["estado"],
      prioridad: "media" as Proyecto["prioridad"],
      fechaInicio: "",
      fechaFin: "",
      presupuesto: 0
    }
  });

  // Cargar datos iniciales
  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      await Promise.all([fetchClientes(), fetchProyectos(), fetchTareas()]);
    } catch (err: any) {
      setError("Error al cargar datos: " + err.message);
    } finally {
      setLoading(false);
    }
  }, [fetchClientes, fetchProyectos, fetchTareas]);

  useEffect(() => {
    let mounted = true;
    const timer = setTimeout(() => { if (mounted) setLoading(false); }, 8000);
    loadData();
    return () => { mounted = false; clearTimeout(timer); };
  }, [loadData]);

  useEffect(() => {
    // datos ya viven en los selectores del store
  }, [proyectos.length, clientes.length]);

  // Sistema de Magic Links: Genera una URL pública temporal para el cliente
  const handleGenerateMagicLink = (proyecto: Proyecto) => {
    const baseUrl = typeof window !== "undefined" ? window.location.origin : "";
    // Sugerencia: Asegúrate de crear la ruta /public/proyecto/$id para que el cliente acceda
    const magicUrl = `${baseUrl}/public/proyecto/${proyecto.id}`;
    
    if (typeof navigator !== "undefined" && navigator.clipboard) if (typeof navigator !== "undefined" && navigator.clipboard) navigator.clipboard.writeText(magicUrl);
    
    globalSnack.show("¡Magic Link copiado! El cliente ahora puede ver su avance sin loguearse.", "success");
  };

  // Generar vista previa del email de cierre
  const prepararPreviewEmailCierre = async (proyecto: Proyecto) => {
    try {
      setLoading(true);
      const emailData = await aiService.generarResumenCierreProyecto(proyecto);
      setPreviewEmailContent(emailData);
      setSelectedProyecto(proyecto);
      setOpenPreviewEmailModal(true);
    } catch (error) {
      globalSnack.show("Error al generar la vista previa del email", "error");
    } finally {
      setLoading(false);
    }
  };

  // Enviar el email después de la vista previa
  const handleEnviarEmailCierre = async () => {
    if (!selectedProyecto || !previewEmailContent) return;
    
    setSendingEmail(true);
    try {
      const cliente = clientes.find(c => String(c.id) === String(selectedProyecto.clienteId));
      if (!cliente?.email) return;

      await emailService.sendRealEmail(
        [cliente.email],
        previewEmailContent.asunto,
        previewEmailContent.cuerpo
      );

      globalSnack.show("¡Email de cierre enviado exitosamente! 📧", "success");
      setOpenPreviewEmailModal(false);
    } catch (error) {
      globalSnack.show("Error al enviar el email", "error");
    } finally {
      setSendingEmail(false);
    }
  };

  // Función para disparar celebración
  const dispararCelebracion = async () => {
    if (typeof window === "undefined") return;
    const confettiModule = await import("canvas-confetti");
    const confetti = confettiModule.default || confettiModule;
    confetti({
      particleCount: 150,
      spread: 70,
      origin: { y: 0.6 },
      colors: ["#e91e63", "#daa520", "#2196f3"]
    });
  };

  // Funciones de manejo
  const handleOpenProyectoModal = (proyecto?: Proyecto) => {
    if (proyecto) {
      setEditingProyecto(proyecto);
      reset({
        nombre: proyecto.nombre,
        descripcion: proyecto.descripcion,
        clienteId: proyecto.clienteId,
        servicios: proyecto.servicios,
        estado: proyecto.estado,
        prioridad: proyecto.prioridad,
        fechaInicio: proyecto.fechaInicio,
        fechaFin: proyecto.fechaFin,
        presupuesto: proyecto.presupuesto
      });
    } else {
      setEditingProyecto(null);
      reset({
        nombre: "",
        descripcion: "",
        clienteId: "",
        servicios: [],
        estado: "planificacion",
        prioridad: "media",
        fechaInicio: "",
        fechaFin: "",
        presupuesto: 0
      });
    }
    setOpenProyectoModal(true);
  };

  const handleCloseProyectoModal = () => {
    setOpenProyectoModal(false);
    setEditingProyecto(null);
  };

  const loadRelatedForSelected = async () => {
    if (!selectedProyecto?.id) { setRelatedDocs([]); setRelatedFacturas([]); return; }
    try {
      setLoadingRelated(true);
      const [docsRes, facRes] = await Promise.allSettled([
        documentosService.getAll(),
        facturasService.getAll()
      ]);
      const docs = (docsRes.status === 'fulfilled' ? docsRes.value : []) as any[];
      const facs = (facRes.status === 'fulfilled' ? facRes.value : []) as any[];
      const pid = String(selectedProyecto.id);
      setRelatedDocs(docs.filter((d: any) => String(d.proyecto_id) === pid));
      setRelatedFacturas(facs.filter((f: any) => String(f.proyecto_id) === pid));
    } catch (err: any) {
      console.warn('Error cargando relacionados:', err?.message);
    } finally {
      setLoadingRelated(false);
    }
  };

  useEffect(() => {
    loadRelatedForSelected();
  }, [selectedProyecto?.id]);

  const handleSaveProyecto = async (data: z.infer<typeof proyectoSchema>) => {
    try {
      if (data.estado === "completado") {
        const tareasActuales = editingProyecto?.tareas || [];
        const pendientes = tareasActuales.filter((t: TareaProyecto) => !t.completada).length;
        
        if (pendientes > 0 && !isAdmin) {
          globalSnack.show(
            `Acción bloqueada: No se puede completar el proyecto mientras existan ${pendientes} tareas pendientes.`, 
            "warning"
          );
          return;
        } else if (pendientes > 0 && isAdmin) {
          globalSnack.show(
            `Proyecto forzado a completado por Administrador (${pendientes} pendientes ignoradas).`, 
            "info"
          );
        }
      }

      const fase = (editingProyecto?.faseAdministrativa || data.estado === "completado" ? "operacion" : "operacion") as Proyecto["faseAdministrativa"];
      if (fase === "operacion" && !editingProyecto?.onboardingChecklist?.identidad_digital) {
        globalSnack.show(
          "BLOQUEO_OPERATIVO: Falta Brief de Identidad aprobado antes de pasar a Operación.",
          "error"
        );
        return;
      }

      const cliente = clientes.find(c => String(c.id) === String(data.clienteId));
      const equipoReal = (await equipoService.getAll()) || [];
      const responsablePrincipal = equipoReal.length > 0 ? equipoReal[0].nombre : "Juan José";
      
      // --- LÓGICA DE PLANTILLAS AUTOMÁTICAS ---
      let tareasIniciales: TareaProyecto[] = editingProyecto?.tareas || [];
      
      if (!editingProyecto) {
        // Si es un proyecto nuevo, buscamos plantillas que coincidan con los servicios elegidos
        const plantillasDisponibles = [
          { servicio: "SEO", tareas: ["Auditoría Técnica", "Keyword Research", "Optimización On-Page", "Reporte Mensual"] },
          { servicio: "Social Media", tareas: ["Guiones de Reels", "Grabación", "Edición Jessica López", "Publicación"] },
          { servicio: "Diseño Web", tareas: ["Estructura", "Diseño UI", "Desarrollo", "Lanzamiento"] }
        ];

        const tareasDePlantilla = data.servicios.flatMap(serv => {
          const plantilla = plantillasDisponibles.find(p => p.servicio === serv || serv.includes(p.servicio));
          return plantilla ? plantilla.tareas : [];
        });

        if (tareasDePlantilla.length > 0) {
          tareasIniciales = tareasDePlantilla.map((nombre, idx) => ({
            id: `temp-${Date.now()}-${idx}`,
            nombre,
            completada: false,
            responsable: nombre.includes("Edición") ? (equipoReal.find((e: any) => e.especialidad.includes("Reels"))?.nombre || "Jessica López") : responsablePrincipal,
            fechaLimite: new Date(Date.now() + (idx + 1) * 86400000).toISOString().split('T')[0]
          }));
        }
      }

      const nuevoProyecto: Proyecto = {
        id: editingProyecto?.id || Date.now().toString(),
        nombre: data.nombre,
        descripcion: data.descripcion,
        clienteId: Number(data.clienteId),
        clienteNombre: cliente?.nombre || "Cliente Desconocido",
        servicios: data.servicios,
        estado: data.estado,
        prioridad: data.prioridad,
        fechaInicio: data.fechaInicio,
        fechaFin: data.fechaFin,
        progreso: editingProyecto?.progreso || 0,
        presupuesto: data.presupuesto,
        costoActual: editingProyecto?.costoActual || 0,
        tareas: tareasIniciales,
        recursos: editingProyecto?.recursos || [],
        faseAdministrativa: editingProyecto?.faseAdministrativa || "operacion",
        montoPagado: editingProyecto?.montoPagado || 0,
        estadoPago: editingProyecto?.estadoPago || (data.presupuesto > 0 ? "pendiente" : "pagado"),
        metodoPago: editingProyecto?.metodoPago,
        onboardingChecklist: editingProyecto?.onboardingChecklist || {
          analisis_presencia: false,
          identidad_digital: false,
          solicitud_accesos: false,
          creacion_cronograma: false,
          anticipo_50: false
        },
        planContenido: editingProyecto?.planContenido || { reels: [], stories: [], pauta: [] },
        creadoEn: editingProyecto?.creadoEn || new Date().toISOString(),
        actualizadoEn: new Date().toISOString()
      };

      if (editingProyecto) {
        await proyectosService.update(editingProyecto.id, nuevoProyecto);
        useCRMStore.setState((state) => ({ proyectos: state.proyectos.map((p: any) => p.id === editingProyecto.id ? nuevoProyecto : p) }));
        globalSnack.show("Proyecto actualizado correctamente", "success");

        await logsService.create({
          accion: "Actualización de Proyecto",
          modulo: "Proyectos",
          detalle: `Se actualizó el proyecto ${nuevoProyecto.nombre}`,
          usuario: "Juan José Álvarez"
        });
        
        if (nuevoProyecto.estado === "completado" && editingProyecto?.estado !== "completado") {
          dispararCelebracion();
          prepararPreviewEmailCierre(nuevoProyecto);
        }
      } else {
        await proyectosService.create(nuevoProyecto);
        useCRMStore.setState((state) => ({ proyectos: [...state.proyectos, nuevoProyecto] }));
        globalSnack.show("Proyecto creado correctamente", "success");
      }

      handleCloseProyectoModal();
    } catch (err: any) {
      globalSnack.show("Error al guardar proyecto: " + err.message, "error");
    }
  };

  const handleDeleteProyecto = (item: any) => setDeleteTarget(item);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await proyectosService.delete(deleteTarget.id);
      globalSnack.show("Proyecto eliminado correctamente", "success");
    } catch (err: any) {
      globalSnack.show(err.message || "Error al eliminar", "error");
    } finally {
      setDeleteTarget(null);
    }
  };

  // handleAddTarea removed: unused


  // handleToggleTarea removed: unused


  const handleExportProjectToCSV = (proyecto: Proyecto) => {
    const headers = [
      "ID Proyecto", "Nombre Proyecto", "Descripción", "Cliente ID", "Cliente Nombre",
      "Servicios", "Estado", "Prioridad", "Fecha Inicio", "Fecha Fin", "Progreso",
      "Presupuesto", "Costo Actual", "Monto Pagado", "Estado Pago", "Fase Administrativa",
      "Reels (Texto::Completada::Responsable)",
      "Stories (Texto::Completada::Responsable)",
      "Pauta (Texto::Completada::Responsable)",
      "Recursos (Nombre::URL::Tipo)",
      "Tareas (Nombre::Completada::Responsable::Fecha Límite)",
      "Onboarding Checklist (Analisis Presencia)", "Onboarding Checklist (Identidad Digital)",
      "Onboarding Checklist (Solicitud Accesos)", "Onboarding Checklist (Creacion Cronograma)",
      "Onboarding Checklist (Anticipo 50%)",
      "Creado En", "Actualizado En"
    ];

    const rowData = [
      proyecto.id, proyecto.nombre, proyecto.descripcion, proyecto.clienteId, proyecto.clienteNombre,
      proyecto.servicios.join(';'), proyecto.estado, proyecto.prioridad, proyecto.fechaInicio,
      proyecto.fechaFin, proyecto.progreso, proyecto.presupuesto, proyecto.costoActual,
      proyecto.montoPagado, proyecto.estadoPago, proyecto.faseAdministrativa,
      formatNestedItemsForCSV(proyecto.planContenido?.reels || [], 'plan'),
      formatNestedItemsForCSV(proyecto.planContenido?.stories || [], 'plan'),
      formatNestedItemsForCSV(proyecto.planContenido?.pauta || [], 'plan'),
      formatNestedItemsForCSV(proyecto.recursos || [], 'resource'),
      formatNestedItemsForCSV(proyecto.tareas || [], 'task'),
      proyecto.onboardingChecklist?.analisis_presencia ? 'Sí' : 'No',
      proyecto.onboardingChecklist?.identidad_digital ? 'Sí' : 'No',
      proyecto.onboardingChecklist?.solicitud_accesos ? 'Sí' : 'No',
      proyecto.onboardingChecklist?.creacion_cronograma ? 'Sí' : 'No',
      proyecto.onboardingChecklist?.anticipo_50 ? 'Sí' : 'No',
      proyecto.creadoEn, proyecto.actualizadoEn
    ];

    const csvContent = [
      headers.map(h => `"${h}"`).join(','),
      rowData.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `proyecto_${proyecto.nombre.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    globalSnack.show(`Datos del proyecto "${proyecto.nombre}" exportados a CSV.`, "success");
  };

  // handleDeleteTarea removed: unused

  const handleAddRecurso = async (tipo: RecursoProyecto["tipo"]) => {
    if (!selectedProyecto || !nuevoRecursoUrl.trim()) return;

    const nuevo: RecursoProyecto = {
      id: Date.now().toString(),
      tipo,
      nombre: nuevoRecursoNombre || (tipo === 'drive' ? 'Carpeta Drive' : tipo === 'sheet' ? 'Google Sheet' : 'Documento'),
      url: nuevoRecursoUrl.startsWith('http') ? nuevoRecursoUrl : `https://${nuevoRecursoUrl}`
    };

    const recursosActualizados = [...(selectedProyecto.recursos || []), nuevo];
    try {
      const proyectoActualizado = await proyectosService.update(selectedProyecto.id, { recursos: recursosActualizados });
      useCRMStore.setState((state) => ({ proyectos: state.proyectos.map((p: any) => p.id === selectedProyecto.id ? proyectoActualizado : p) }));
      setSelectedProyecto(proyectoActualizado);
      setNuevoRecursoNombre("");
      setNuevoRecursoUrl("");
    } catch (err: any) {
      globalSnack.show("Error al añadir recurso", "error");
    }
  };

  const handleDeleteRecurso = async (recursoId: string) => {
    if (!selectedProyecto) return;
    
    const recursosActualizados = selectedProyecto.recursos.filter(r => r.id !== recursoId);
    try {
      const proyectoActualizado = await proyectosService.update(selectedProyecto.id, { recursos: recursosActualizados });
      useCRMStore.setState((state) => ({ proyectos: state.proyectos.map((p: any) => p.id === selectedProyecto.id ? proyectoActualizado : p) }));
      setSelectedProyecto(proyectoActualizado);
    } catch (err: any) {
      globalSnack.show("Error al eliminar recurso", "error");
    }
  };

  // Helper to format nested array items for CSV
  const formatNestedItemsForCSV = (items: (string | PlanItem)[] | RecursoProyecto[] | TareaProyecto[], type: 'plan' | 'resource' | 'task') => {
    if (!items || items.length === 0) return '';
    return items.map(item => {
      if (type === 'plan') {
        const planItem = item as (string | PlanItem);
        const texto = typeof planItem === 'string' ? planItem : planItem.texto;
        const completada = typeof planItem === 'string' ? false : planItem.completada;
        const responsable = typeof planItem === 'string' ? '' : (planItem.responsable || '');
        return `${texto}::${completada ? 'Sí' : 'No'}::${responsable}`;
      } else if (type === 'resource') {
        const resourceItem = item as RecursoProyecto;
        return `${resourceItem.nombre}::${resourceItem.url}::${resourceItem.tipo}`;
      } else if (type === 'task') {
        const taskItem = item as TareaProyecto;
        return `${taskItem.nombre}::${taskItem.completada ? 'Sí' : 'No'}::${taskItem.responsable}::${taskItem.fechaLimite}`;
      }
      return '';
    }).join(' | '); // Use pipe as a separator for multiple items
  };

  const handleGenerarPlanIA = async () => {
    if (!selectedProyecto) return;
    
    setGeneratingPlan(true);
    try {
      const plan = await aiService.generarPlanContenido(selectedProyecto);
      
      // Convertir strings de la IA a objetos PlanItem para gestionar el estado de "Grabado"
      const formattedPlan = {
        reels: plan.reels.map(texto => ({ texto, completada: false, responsable: "Jessica López" })),
        stories: plan.stories.map(texto => ({ texto, completada: false, responsable: "Juan José" })),
        pauta: plan.pauta.map(texto => ({ texto, completada: false, responsable: "Jessica López" }))
      };

      const proyectoActualizado = await proyectosService.update(selectedProyecto.id, { 
        planContenido: formattedPlan 
      });
      
      useCRMStore.setState((state) => ({ proyectos: state.proyectos.map((p: any) => p.id === selectedProyecto.id ? proyectoActualizado : p) }));
      setSelectedProyecto(proyectoActualizado);
      globalSnack.show("¡Plan de contenido generado con éxito! ✨", "success");
    } catch (err: any) {
            globalSnack.show("Error al generar el plan con IA", "error");
    } finally {
      setGeneratingPlan(false);
    }
  };

  const handleTogglePlanItem = async (tipo: "reels" | "stories" | "pauta", index: number) => {
    if (!selectedProyecto || !selectedProyecto.planContenido) return;

    const nuevoPlan = { ...selectedProyecto.planContenido };
    const items = [...(nuevoPlan[tipo] || [])];
    
    const item = items[index];
    if (typeof item === 'string') {
      items[index] = { texto: item, completada: true };
    } else {
      items[index] = { ...item, completada: !item.completada };
    }
    
    nuevoPlan[tipo] = items;

    try {
      const proyectoActualizado = await proyectosService.update(selectedProyecto.id, { 
        planContenido: nuevoPlan 
      });
      useCRMStore.setState((state) => ({ proyectos: state.proyectos.map((p: any) => p.id === selectedProyecto.id ? proyectoActualizado : p) }));
      setSelectedProyecto(proyectoActualizado);
    } catch (err: any) {
            globalSnack.show("Error al actualizar item del plan", "error");
    }
  };

  const handleUpdateOnboarding = async (proyecto: Proyecto, key: string, value: boolean) => {
    const nuevaChecklist = { 
      ...(proyecto.onboardingChecklist || {}), 
      [key]: value 
    };

    try {
      const proyectoActualizado = await proyectosService.update(String(proyecto.id), { 
        onboardingChecklist: nuevaChecklist 
      });
      useCRMStore.setState((state) => ({ proyectos: state.proyectos.map((p: any) => p.id === proyecto.id ? proyectoActualizado : p) }));
      setSelectedProyecto(proyectoActualizado);
    } catch (err: any) {
      globalSnack.show("Error al actualizar checklist", "error");
    }
  };

  const handleUpdatePago = async (proyecto: Proyecto, monto: number) => {
    try {
      const nuevoMonto = Number(monto);
      let nuevoEstadoPago: Proyecto["estadoPago"] = "pendiente";
      
      if (nuevoMonto >= proyecto.presupuesto) nuevoEstadoPago = "pagado";
      else if (nuevoMonto > 0) nuevoEstadoPago = "parcial";

      const proyectoActualizado = await proyectosService.update(String(proyecto.id), { 
        montoPagado: nuevoMonto,
        estadoPago: nuevoEstadoPago
      });
      
      useCRMStore.setState((state) => ({ proyectos: state.proyectos.map((p: any) => p.id === proyecto.id ? proyectoActualizado : p) }));
      setSelectedProyecto(proyectoActualizado);
      globalSnack.show("Pago actualizado ✓", "success");
    } catch (err: any) {
      globalSnack.show("Error al actualizar pago", "error");
    }
  };

  const handleCambiarFase = async (proyecto: Proyecto, nuevaFase: Proyecto["faseAdministrativa"]) => {
    try {
      const actualizadoEn = new Date().toISOString();
      const proyectoActualizado = await proyectosService.update(String(proyecto.id), { 
        faseAdministrativa: nuevaFase, 
        actualizadoEn 
      });
      
      useCRMStore.setState((state) => ({ proyectos: state.proyectos.map((p: any) => p.id === proyecto.id ? proyectoActualizado : p) }));
      setSelectedProyecto(proyectoActualizado);
      globalSnack.show(
        `Fase de proyecto actualizada a ${nuevaFase.toUpperCase()}`, 
        "success"
      );
    } catch (err: any) {
      globalSnack.show("Error al actualizar la fase del proyecto", "error");
    }
  };

  const handleCambiarEstado = async (proyecto: Proyecto, nuevoEstado: Proyecto["estado"]) => {
    try {
      // Validación profesional: No permitir completar si hay tareas pendientes vía botones rápidos
      if (nuevoEstado === "completado") {
        const pendientes = proyecto.tareas?.filter(t => !t.completada).length || 0;

        if (pendientes > 0 && !isAdmin) {
          globalSnack.show(
            `Control de Calidad: El proyecto tiene ${pendientes} tareas pendientes. Finalízalas todas antes de completar el proyecto.`,
            "warning"
          );
          return;
        } else if (pendientes > 0 && isAdmin) {
          // Notificación de forzado
          globalSnack.show(
            "Forzando cierre de proyecto (Rol Admin).",
            "info"
          );
        }
      }

      const actualizadoEn = new Date().toISOString();
      await proyectosService.update(String(proyecto.id), { estado: nuevoEstado, actualizadoEn });

      useCRMStore.setState((state) => ({ proyectos: state.proyectos.map((p: any) => p.id === proyecto.id ? { ...p, estado: nuevoEstado, actualizadoEn } : p) }));

      if (nuevoEstado === "completado") {
        dispararCelebracion();
        prepararPreviewEmailCierre(proyecto);
      }

      globalSnack.show(
        `Estado del proyecto cambiado a "${nuevoEstado}"`,
        "success"
      );
    } catch (err: any) {
      globalSnack.show("Error al cambiar estado: " + err.message, "error");
    }
  };

  // --- Documentos: generar y ver ---
  const generarDocumentoProyecto = async (proyecto: Proyecto) => {
    try {
      const { generarYGuardarDocumento } = await import("../services/docsHelper");
      const res = await generarYGuardarDocumento("propuesta", {
        id: proyecto.id,
        cliente_id: proyecto.clienteId ? Number(proyecto.clienteId) : undefined,
        proyecto_id: proyecto.id,
        nombre: proyecto.nombre,
        descripcion: proyecto.descripcion,
        servicios: proyecto.servicios,
        estado: proyecto.estado,
        presupuesto: proyecto.presupuesto,
        fechaInicio: proyecto.fechaInicio,
        fechaFin: proyecto.fechaFin,
        clienteNombre: proyecto.clienteNombre,
      });
      if (res.ok) {
        setDocumentoUrl(res.url);
        globalSnack.show(`Documento "${proyecto.nombre}" generado.`, "success");
      } else {
        globalSnack.show(res.error || "Error generando documento", "error");
      }
    } catch (err: any) {
      globalSnack.show(err.message || "Error generando documento", "error");
    }
  };

  const verDocumentoProyecto = (proyecto: Proyecto) => {
    const url = proyecto.url_documento || documentoUrl;
    if (!url) {
      globalSnack.show("Primero genera el documento", "warning");
      return;
    }
    window.open(url, "_blank", "noopener,noreferrer");
  };

  // Funciones de filtrado
  const getProyectosFiltrados = () => {
    return (proyectos || []).filter(proyecto => {
      const coincideCliente = !filtroCliente ||
        proyecto.clienteNombre.toLowerCase().includes(filtroCliente.toLowerCase());
      const coincideEstado = !filtroEstado || proyecto.estado === filtroEstado;
      const coincidePrioridad = !filtroPrioridad || proyecto.prioridad === filtroPrioridad;

      return coincideCliente && coincideEstado && coincidePrioridad;
    });
  };

  const getProyectosPorTab = () => {
    const filtrados = getProyectosFiltrados();
    
    switch (activeTab) {
      case "activos":
        return filtrados.filter(p => p.estado === "planificacion" || p.estado === "en_progreso");
      case "completados":
        return filtrados.filter(p => p.estado === "completado");
      case "pausados":
        return filtrados.filter(p => p.estado === "pausado");
      case "todos":
      default:
        return filtrados;
    }
  };

  const onDragEndProject = async (result: any) => {
    if (!result.destination) return;
    const proyectoId = result.draggableId;
    const nuevoEstado = result.destination.droppableId as Proyecto["estado"];
    const proyecto = proyectos.find(p => String(p.id) === String(proyectoId));
    if (!proyecto || proyecto.estado === nuevoEstado) return;

    const prev = proyectos.map(p => p.id === Number(proyectoId) ? { ...p, estado: nuevoEstado } : p);
    useCRMStore.setState({ proyectos: prev });
    try {
      const actualizadoEn = new Date().toISOString();
      await proyectosService.update(String(proyecto.id), { estado: nuevoEstado, actualizadoEn });
      globalSnack.show(`Proyecto movido a ${nuevoEstado.replace("_", " ")}`, "success");
    } catch (err: any) {
      globalSnack.show("Error al mover proyecto: " + err.message, "error");
      loadData();
    }
  };

  // Funciones de utilidad
  const getEstadoColor = (estado: Proyecto["estado"]) => {
    const map: Record<string, string> = {
      planificacion: STATUS.planificacion,
      en_progreso: STATUS.enProgreso,
      pausado: "#9e9e9e",
      completado: STATUS.completado,
      cancelado: STATUS.cancelado,
      renovacion: STATUS.urgente,
    };
    return map[estado] || "#9e9e9e";
  };

  const getPrioridadColor = (prioridad: Proyecto["prioridad"]) => {
    const map: Record<string, string> = {
      baja: STATUS.baja,
      media: STATUS.media,
      alta: STATUS.alta,
      urgente: STATUS.urgente,
    };
    return map[prioridad] || "#9e9e9e";
  };

  const formatCOP = (value: number) => {
    return new Intl.NumberFormat("es-CO", {
      style: "currency",
      currency: "COP",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(value);
  };

  const proyectosFiltrados = getProyectosPorTab();

  const AddTaskMiniProyecto = ({ proyectoId, onCreated }: { proyectoId: string | number; onCreated?: () => void }) => {
    const [open, setOpen] = useState(false);
    const [titulo, setTitulo] = useState("");
    const [fechaLimite, setFechaLimite] = useState("");
    // migrated to globalSnack

    const crear = async () => {
      try {
        const payload: any = {
          titulo,
          descripcion: 'Tarea desde proyecto',
          fecha: fechaLimite || new Date().toISOString().split('T')[0],
          prioridad: 'Media',
          estado: 'Pendiente',
          tipo: 'Tarea',
          proyecto_id: Number(proyectoId)
        };
        await tareasService.create(payload);
        globalSnack.show('Tarea creada', 'success');
        setOpen(false);
        setTitulo('');
        setFechaLimite('');
        onCreated?.();
      } catch (err: any) { globalSnack.show(err.message || 'Error creando tarea', 'error'); }
    };

    return (
      <>
        <Button size="small" variant="outlined" startIcon={<Plus size={14} />} onClick={() => setOpen(true)}>Nueva</Button>
        <Dialog open={open} onClose={() => setOpen(false)} maxWidth="xs" fullWidth>
          <DialogTitle>Nueva tarea<IconButton onClick={() => setOpen(false)} size="small"><X /></IconButton></DialogTitle>
          <DialogContent>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, mt: 1 }}>
              <TextField label="Título" fullWidth size="small" value={titulo} onChange={(e) => setTitulo(e.target.value)} />
              <TextField label="Fecha límite" type="date" fullWidth size="small" InputLabelProps={{ shrink: true }} value={fechaLimite} onChange={(e) => setFechaLimite(e.target.value)} />
            </Box>
          </DialogContent>
          <DialogActions sx={{ p: 1.5 }}>
            <Button onClick={() => setOpen(false)} variant="outlined" size="small">Cancelar</Button>
            <Button onClick={crear} variant="contained" size="small" disabled={!titulo.trim()}>Guardar</Button>
          </DialogActions>
        </Dialog>
      </>
    );
  };

  const TareasProyectoList = ({ proyectoId, tareas, fetchTareas }: { proyectoId: string | number; tareas: any[]; fetchTareas: () => Promise<void> }) => {
    // migrated to globalSnack
    const [tareaTarget, setTareaTarget] = useState<any>(null);
    const tareasProyecto = tareas.filter((t: any) => String(t.proyecto_id) === String(proyectoId));

    const toggle = async (t: any) => {
      try {
        await tareasService.update(t.id, { estado: t.estado === 'Completada' ? 'Pendiente' : 'Completada' });
        await fetchTareas();
      } catch (err: any) { globalSnack.show(err.message || 'Error', 'error'); }
    };

    const eliminar = (t: any) => setTareaTarget(t);

    const confirmarEliminarTarea = async () => {
      if (!tareaTarget) return;
      try {
        await tareasService.delete(tareaTarget.id);
        await fetchTareas();
        globalSnack.show('Tarea eliminada', 'success');
      } catch (err: any) {
        globalSnack.show(err.message || 'Error', 'error');
      } finally {
        setTareaTarget(null);
      }
    };

    if (tareasProyecto.length === 0) return <Alert severity="info" sx={{ mt: 1 }}>Sin tareas para este proyecto.</Alert>;

    return (
      <>
      <List dense sx={{ mt: 1 }}>
        {tareasProyecto.map((t: any) => (
          <ListItem key={t.id} divider sx={{ border: '1px solid #eee', borderRadius: 2, mb: 1, bgcolor: 'background.paper' }}>
            <ListItemIcon sx={{ minWidth: 36 }}>
              <IconButton size="small" aria-label="Ver detalle del proyecto" onClick={() => toggle(t)}>
                {t.estado === 'Completada' ? <CheckCircle size={18} color="#4caf50" /> : <Circle size={18} color="#9e9e9e" />}
              </IconButton>
            </ListItemIcon>
            <ListItemText
              primary={<Typography variant="body2" sx={{ textDecoration: t.estado === 'Completada' ? 'line-through' : 'none' }}>{t.titulo}</Typography>}
              secondary={<Typography variant="caption">{t.prioridad || 'Media'} • {t.fecha ? new Date(t.fecha).toLocaleDateString('es-CO') : ''}</Typography>}
            />
            <IconButton size="small" aria-label="Ver detalle del proyecto" color="error" onClick={() => eliminar(t)}><Trash2 size={16} /></IconButton>
          </ListItem>
        ))}
      </List>
      <ConfirmDialog
        open={!!tareaTarget}
        mensaje={`¿Eliminar la tarea "${tareaTarget?.titulo || ''}"? Esta acción no se puede deshacer.`}
        onConfirm={confirmarEliminarTarea}
        onCancel={() => setTareaTarget(null)}
      />
      </>
    );
  };

  return (
    <Box sx={{ p: { xs: 1, sm: 2, md: 3 } }}>
      {/* Header compacto */}
      {/* Header compacto mobile */}
      <Box sx={{ mb: { xs: 2.5, sm: 3 } }}>
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: { xs: 1, sm: 1.5 }, flexWrap: "wrap", gap: 1 }}>
          <Typography variant="h6" sx={{ fontSize: { xs: '1rem', sm: '1.15rem' } }}>Proyectos</Typography>
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
            <Button size="small" startIcon={<FiRefreshCw size={14} />} onClick={loadData} disabled={loading}>Recargar</Button>
            <Button size="small" variant="contained" startIcon={<FiDownload size={14} />} onClick={() => { useExportCsv("proyectos", ["id","nombre","estado","prioridad","fechaInicio","fechaFin","presupuesto"], () => proyectos.map((p: any) => ({ id: p.id, nombre: p.nombre, estado: p.estado, prioridad: p.prioridad, fechaInicio: p.fechaInicio, fechaFin: p.fechaFin, presupuesto: p.presupuesto }))); globalSnack.show("Exportando proyectos a CSV", "info"); }}>CSV</Button>
            <Button size="small" variant="contained" startIcon={<FiPlus size={16} />} onClick={() => handleOpenProyectoModal()}>Nuevo</Button>
          </Box>
        </Box>
      </Box>

      {/* Filtros compactos */}
      <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mb: 2 }}>
        <TextField fullWidth size="small" placeholder="Buscar cliente..." value={filtroCliente} onChange={(e) => setFiltroCliente(e.target.value)} InputProps={{ startAdornment: <InputAdornment position="start"><Users size={16} /></InputAdornment> }} />
        <FormControl size="small" sx={{ minWidth: 140 }}>
          <InputLabel>Estado</InputLabel>
          <Select value={filtroEstado} label="Estado" onChange={(e) => setFiltroEstado(e.target.value)}>
            <MenuItem value="">Todos</MenuItem>
            <MenuItem value="planificacion">Planificación</MenuItem>
            <MenuItem value="en_progreso">En progreso</MenuItem>
            <MenuItem value="pausado">Pausado</MenuItem>
            <MenuItem value="completado">Completado</MenuItem>
            <MenuItem value="cancelado">Cancelado</MenuItem>
          </Select>
        </FormControl>
        <FormControl size="small" sx={{ minWidth: 140 }}>
          <InputLabel>Prioridad</InputLabel>
          <Select value={filtroPrioridad} label="Prioridad" onChange={(e) => setFiltroPrioridad(e.target.value)}>
            <MenuItem value="">Todas</MenuItem>
            <MenuItem value="baja">Baja</MenuItem>
            <MenuItem value="media">Media</MenuItem>
            <MenuItem value="alta">Alta</MenuItem>
            <MenuItem value="urgente">Urgente</MenuItem>
          </Select>
        </FormControl>
      </Box>

      {/* Tabs compactos */}
      <Box sx={{ display: "flex", gap: 1, mb: 2, overflowX: "auto", pb: 0.5, flexWrap: "wrap", alignItems: "center" }}>
        {[
          { key: "activos", label: `Activos (${proyectos.filter(p => p.estado === "planificacion" || p.estado === "en_progreso").length})`, icon: <Play size={14} /> },
          { key: "completados", label: `Completados (${proyectos.filter(p => p.estado === "completado").length})`, icon: <CheckCircle size={14} /> },
          { key: "pausados", label: `Pausados (${proyectos.filter(p => p.estado === "pausado").length})`, icon: <Pause size={14} /> },
          { key: "todos", label: `Todos (${proyectos.length})`, icon: <Folder size={14} /> },
        ].map((tab) => (
          <Chip
            key={tab.key}
            icon={tab.icon}
            label={tab.label}
            variant={activeTab === tab.key ? "filled" : "outlined"}
            color={activeTab === tab.key ? "primary" : "default"}
            onClick={() => setActiveTab(tab.key)}
            sx={{ borderRadius: 2 }}
          />
        ))}
        <Box sx={{ ml: "auto", display: "flex", gap: 0.5 }}>
          <Button size="small" variant={viewMode === "grid" ? "contained" : "text"} onClick={() => setViewMode("grid")}>Grid</Button>
          <Button size="small" variant={viewMode === "kanban" ? "contained" : "text"} onClick={() => setViewMode("kanban")}>Pipeline</Button>
        </Box>
      </Box>

      {error && <ErrorState title="No se pudieron cargar los proyectos" message={error} />}

      {loading && <SkeletonList rows={4} />}

      {!loading && !error && proyectosFiltrados.length === 0 && (
        <EmptyState title="Sin proyectos" description="Creá el primer proyecto para organizar el trabajo." actionLabel="Nuevo proyecto" />
      )}

      {!loading && !error && proyectosFiltrados.length > 0 && (
        <Grid container spacing={{ xs: 1, sm: 1.5 }}>
          {proyectosFiltrados.map((proyecto) => (
            <Grid item xs={12} sm={6} md={4} lg={3} key={proyecto.id}>
              <Card sx={{ 
                height: "100%", 
                display: "flex", 
                flexDirection: { xs: "column", sm: "row", md: "column" },
                borderRadius: 2
              }}>
                <CardContent sx={{ 
                  flexGrow: 1, 
                  '&:last-child': { pb: { xs: 1, sm: 2 } }, 
                  p: { xs: 1, sm: 1.5, md: 2 },
                  width: '100%'
                }}>
                  <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", mb: { xs: 0.5, sm: 1.5 }, gap: 1, flexWrap: "wrap" }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: "bold", lineHeight: 1.2, fontSize: { xs: '0.85rem', sm: '1rem' } }}>
                      {proyecto.nombre}
                    </Typography>
                    <Typography variant="caption" sx={{ color: "text.secondary", display: "block", whiteSpace: 'nowrap', fontSize: { xs: '0.7rem', sm: '0.8rem' } }}>
                      ID: {proyecto.id} • {proyecto.clienteNombre || proyecto.clienteId || "Sin asignar"}
                    </Typography>
                  </Box>

                  <Box sx={{ display: "flex", gap: 0.5, mb: { xs: 0.5, sm: 1.5 }, flexWrap: "wrap" }}>
                    <Chip
                      label={proyecto.estado.replace("_", " ")}
                      size="small"
                      sx={{
                        backgroundColor: getEstadoColor(proyecto.estado),
                        color: "white",
                        fontSize: { xs: '0.6rem', sm: '0.65rem' },
                        height: { xs: 18, sm: 20 }
                      }}
                    />
                    <Chip
                      label={proyecto.prioridad}
                      size="small"
                      sx={{
                        backgroundColor: getPrioridadColor(proyecto.prioridad),
                        color: "white",
                        fontSize: { xs: '0.6rem', sm: '0.65rem' },
                        height: { xs: 18, sm: 20 }
                      }}
                    />
                  </Box>

                  <Box sx={{ display: { xs: 'none', md: 'block' } }}>
                    <Typography variant="caption" color="text.secondary" sx={{ mb: 1.5, display: 'block' }}>
                      {proyecto.descripcion}
                    </Typography>

                    <Box sx={{ mb: 1.5 }}>
                      <Typography variant="caption" sx={{ fontWeight: "bold", mb: 0.5, display: 'block' }}>
                        Cliente: {proyecto.clienteNombre}
                      </Typography>
                      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5 }}>
                        {(proyecto.servicios || []).map((servicio: string, index: number) => (
                          <Chip
                            key={index}
                            label={servicio}
                            size="small"
                            variant="outlined"
                            sx={{ fontSize: "0.6rem", height: 20 }}
                          />
                        ))}
                      </Box>
                    </Box>

                    <Box sx={{ mb: 1.5 }}>
                      <Box sx={{ display: "flex", justifyContent: "space-between", mb: 0.5 }}>
                        <Typography variant="caption" sx={{ fontWeight: "bold" }}>
                          Progreso: {proyecto.progreso}%
                        </Typography>
                      </Box>
                      <LinearProgress 
                        variant="determinate" 
                        value={proyecto.progreso} 
                        sx={{ height: 6, borderRadius: 3, backgroundColor: "#e0e0e0", "& .MuiLinearProgress-bar": { borderRadius: 3, backgroundColor: getEstadoColor(proyecto.estado) } }}
                      />
                    </Box>

                    <Box sx={{ display: "flex", justifyContent: "space-between", mb: 1 }}>
                      <Typography variant="caption" color="text.secondary">
                        {format(new Date(proyecto.fechaInicio), "dd/MM/yyyy")}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {format(new Date(proyecto.fechaFin), "dd/MM/yyyy")}
                      </Typography>
                    </Box>

                    <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 1 }}>
                      <Typography variant="caption" sx={{ fontWeight: "bold" }}>
                        {formatCOP(proyecto.presupuesto)}
                      </Typography>
                      <Typography variant="caption" sx={{ fontWeight: "bold", color: (Number(proyecto.costoActual || 0) > proyecto.presupuesto) ? "#f44336" : "#4caf50" }}>
                        {formatCOP(proyecto.costoActual)}
                      </Typography>
                    </Box>

                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
                      Actualizado: {formatDistanceToNow(new Date(proyecto.actualizadoEn), { addSuffix: true, locale: es })}
                    </Typography>
                  </Box>
                </CardContent>
                
                <CardActions sx={{ 
                  justifyContent: "space-between", 
                  p: { xs: 1, sm: 1.5 },
                  flexDirection: { xs: 'row', md: 'row' },
                  gap: { xs: 0.5, sm: 1 }
                }}>
                  <Box sx={{ display: "flex", gap: { xs: 0.5, sm: 1 } }}>
                    <Tooltip title="Compartir progreso con cliente (Magic Link)">
                      <IconButton size="small" aria-label="Ver detalle del proyecto" color="primary" onClick={() => handleGenerateMagicLink(proyecto)}>
                        <Share2 size={18} />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Ver detalles">
                      <IconButton size="small" aria-label="Ver detalle del proyecto" onClick={() => setSelectedProyecto(proyecto)}>
                        <Eye size={18} />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Editar">
                      <IconButton size="small" aria-label="Ver detalle del proyecto" onClick={() => handleOpenProyectoModal(proyecto)}>
                        <Edit2 size={18} />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title={documentoUrl ? "Ver documento" : "Generar documento"}>
                      <IconButton size="small" aria-label="Ver documento" onClick={() => verDocumentoProyecto(proyecto)} sx={{ color: documentoUrl ? '#1976d2' : '#9e9e9e' }}>
                        <FiEye size={18} />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Generar documento">
                      <IconButton size="small" aria-label="Generar documento" onClick={() => generarDocumentoProyecto(proyecto)}>
                        <FiFileText size={18} />
                      </IconButton>
                    </Tooltip>
                  </Box>
                  <Box sx={{ display: "flex", gap: { xs: 0.5, sm: 1 } }}>
                    {proyecto.estado === "en_progreso" && (
                      <Tooltip title="Pausar">
                        <IconButton size="small" aria-label="Ver detalle del proyecto" onClick={() => handleCambiarEstado(proyecto, "pausado")}>
                          <Pause size={18} />
                        </IconButton>
                      </Tooltip>
                    )}
                    {proyecto.estado === "pausado" && (
                      <Tooltip title="Reanudar">
                        <IconButton size="small" aria-label="Ver detalle del proyecto" onClick={() => handleCambiarEstado(proyecto, "en_progreso")}>
                          <Play size={18} />
                        </IconButton>
                      </Tooltip>
                    )}
                    {proyecto.estado === "en_progreso" && (
                      <Tooltip title="Completar">
                        <IconButton size="small" aria-label="Ver detalle del proyecto" onClick={() => handleCambiarEstado(proyecto, "completado")}>
                          <CheckCircle size={18} />
                        </IconButton>
                      </Tooltip>
                    )}
                    <Tooltip title="Eliminar">
                      <IconButton size="small" aria-label="Ver detalle del proyecto" color="error" onClick={() => handleDeleteProyecto(proyecto)}>
                        <Trash2 size={18} />
                      </IconButton>
                    </Tooltip>
                  </Box>
                </CardActions>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}

      {!loading && !error && proyectosFiltrados.length > 0 && (
        <DragDropContext onDragEnd={onDragEndProject}>
          <Box sx={{ display: 'flex', gap: 2, overflowX: 'auto', pb: 2, minHeight: 400 }}>
            {(["planificacion", "en_progreso", "pausado", "completado", "cancelado"] as const).map(col => {
              const proyectosCol = proyectosFiltrados.filter(p => p.estado === col);
              return (
                <Paper key={col} sx={{ minWidth: 300, flex: 1, p: 2, bgcolor: '#f8f9fa', borderTop: `4px solid ${getEstadoColor(col)}` }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                    <Typography variant="subtitle1" sx={{ fontWeight: "bold" }}>{col.replace("_", " ")}</Typography>
                    <Chip label={proyectosCol.length} size="small" />
                  </Box>
                  <Droppable droppableId={col}>
                    {(provided, snapshot) => (
                      <Box
                        ref={provided.innerRef}
                        {...provided.droppableProps}
                        sx={{ minHeight: 200, bgcolor: snapshot.isDraggingOver ? 'rgba(0,0,0,0.05)' : 'transparent', transition: 'background-color 0.2s', borderRadius: 1 }}
                      >
                        {proyectosCol.map((proyecto, index) => (
                          <Draggable key={proyecto.id} draggableId={String(proyecto.id)} index={index}>
                            {(provided, snapshot) => (
                              <Box ref={provided.innerRef} {...provided.draggableProps} sx={{ mb: 2 }}>
                                <Paper elevation={snapshot.isDragging ? 4 : 1} sx={{ p: 2, borderRadius: 2, borderLeft: `4px solid ${getEstadoColor(proyecto.estado)}` }}>
                                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                    <Box>
                                      <Typography variant="subtitle2" sx={{ fontWeight: "bold" }}>{proyecto.nombre}</Typography>
                                      <Typography variant="body2" color="text.secondary" noWrap sx={{ mb: 1 }}>{proyecto.clienteNombre}</Typography>
                                    </Box>
                                    <Box sx={{ display: 'flex', gap: 0.5 }} {...provided.dragHandleProps}>
                                      <Tooltip title="Ver detalles"><IconButton size="small" aria-label="Ver detalle del proyecto" onClick={() => setSelectedProyecto(proyecto)}><Eye size={16} /></IconButton></Tooltip>
                                      <Tooltip title="Editar"><IconButton size="small" aria-label="Ver detalle del proyecto" onClick={() => handleOpenProyectoModal(proyecto)}><Edit2 size={16} /></IconButton></Tooltip>
                                    </Box>
                                  </Box>
                                  <Box sx={{ display: 'flex', gap: 0.5, mt: 1, flexWrap: 'wrap' }}>
                                    <Chip size="small" label={proyecto.prioridad} />
                                    <Chip size="small" label={`${proyecto.progreso}%`} />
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
      )}

      {/* Modal para crear/editar proyecto */}
      <Dialog open={openProyectoModal} onClose={handleCloseProyectoModal} maxWidth="md" fullWidth>
        <DialogTitle>
          <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            {editingProyecto ? "Editar Proyecto" : "Nuevo Proyecto"}
            <IconButton onClick={handleCloseProyectoModal}>
              <X />
            </IconButton>
          </Box>
        </DialogTitle>
        <form onSubmit={handleSubmit(handleSaveProyecto)}>
          <DialogContent>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2, mt: 2 }}>
            <TextField
              label="Nombre del Proyecto *"
              fullWidth
              {...register("nombre")}
              error={!!errors.nombre}
              helperText={errors.nombre?.message}
            />
            
            <TextField
              label="Descripción"
              fullWidth
              multiline
              rows={3}
              {...register("descripcion")}
              error={!!errors.descripcion}
              helperText={errors.descripcion?.message}
            />
            
            <FormControl fullWidth error={!!errors.clienteId}>
              <InputLabel>Cliente *</InputLabel>
              <Select
                label="Cliente *"
                {...register("clienteId")}
                value={watch("clienteId")}
                onChange={(e) => setValue("clienteId", e.target.value as string)}
              >
                {clientes.map((cliente) => (
                  <MenuItem key={cliente.id} value={cliente.id}>
                    {cliente.nombre}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            
            <FormControl fullWidth error={!!errors.servicios}>
              <InputLabel>Servicios Incluidos *</InputLabel>
              <Select
                multiple
                label="Servicios Incluidos *"
                value={watch("servicios") || []}
                onChange={(e) => setValue("servicios", typeof e.target.value === 'string' ? e.target.value.split(',') : e.target.value)}
                renderValue={(selected) => (
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                    {(selected as string[]).map((value) => (
                      <Chip key={value} label={value} size="small" />
                    ))}
                  </Box>
                )}
              >
                {["SEO", "SEM", "Social Media", "Diseño Web", "Contenido", "Analytics", "E-commerce"].map((name) => (
                  <MenuItem key={name} value={name}>
                    {name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            
            <Grid container spacing={2}>
              <Grid item xs={12} md={6}>
                <FormControl fullWidth>
                  <InputLabel>Estado</InputLabel>
                  <Select
                    label="Estado"
                    {...register("estado")}
                    value={watch("estado")}
                    onChange={(e) => setValue("estado", e.target.value as Proyecto["estado"])}
                  >
                    <MenuItem value="planificacion">Planificación</MenuItem>
                    <MenuItem value="en_progreso">En Progreso</MenuItem>
                    <MenuItem value="pausado">Pausado</MenuItem>
                    <MenuItem value="completado">Completado</MenuItem>
                    <MenuItem value="cancelado">Cancelado</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} md={6}>
                <FormControl fullWidth>
                  <InputLabel>Prioridad</InputLabel>
                  <Select
                    label="Prioridad"
                    {...register("prioridad")}
                    value={watch("prioridad")}
                    onChange={(e) => setValue("prioridad", e.target.value as Proyecto["prioridad"])}
                  >
                    <MenuItem value="baja">Baja</MenuItem>
                    <MenuItem value="media">Media</MenuItem>
                    <MenuItem value="alta">Alta</MenuItem>
                    <MenuItem value="urgente">Urgente</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
            </Grid>
            
            <Grid container spacing={2}>
              <Grid item xs={12} md={6}>
                <TextField
                  label="Fecha de Inicio"
                  type="date"
                  fullWidth
                  InputLabelProps={{ shrink: true }}
                  {...register("fechaInicio")}
                />
              </Grid>
              <Grid item xs={12} md={6}>
                <TextField
                  label="Fecha de Fin"
                  type="date"
                  fullWidth
                  InputLabelProps={{ shrink: true }}
                  {...register("fechaFin")}
                />
              </Grid>
            </Grid>
            
            <TextField
              label="Presupuesto (COP)"
              type="number"
              fullWidth
              {...register("presupuesto", { valueAsNumber: true })}
              error={!!errors.presupuesto}
              helperText={errors.presupuesto?.message}
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseProyectoModal}>Cancelar</Button>
          <Button 
            type="submit"
            variant="contained"
            sx={{ backgroundColor: "#e91e63", '&:hover': { backgroundColor: "#c2185b" } }}
          >
            {editingProyecto ? "Actualizar" : "Crear"} Proyecto
          </Button>
        </DialogActions>
        </form>
      </Dialog>

      {/* Modal de Detalles del Proyecto con Pestaña de Tareas */}
      <Dialog 
        open={Boolean(selectedProyecto)} 
        onClose={() => setSelectedProyecto(null)} 
        maxWidth="md" 
        fullWidth
      >
        {selectedProyecto && (
          <>
            <DialogTitle>
              <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Typography variant="h6" sx={{ fontWeight: "bold" }}>{selectedProyecto.nombre}</Typography>
                  <Tooltip title="Generar enlace público de seguimiento">
                    <IconButton size="small" aria-label="Ver detalle del proyecto" color="primary" onClick={() => handleGenerateMagicLink(selectedProyecto)}>
                      <Share2 size={18} />
                    </IconButton>
                  </Tooltip>
                </Box>
                <IconButton onClick={() => setSelectedProyecto(null)}><X /></IconButton>
              </Box>
              <Tabs 
                value={activeProjectTab} 
                onChange={(_, v) => setActiveProjectTab(v)} 
                textColor="primary" 
                indicatorColor="primary" 
                variant="scrollable" 
                scrollButtons="auto"
                allowScrollButtonsMobile
                sx={{ 
                  mt: 1, 
                  minHeight: { xs: 32, sm: 36 }, 
                  '& .MuiTab-root': { 
                    minHeight: { xs: 32, sm: 36 }, 
                    py: { xs: 0.25, sm: 0.5 }, 
                    fontSize: { xs: '0.65rem', sm: '0.75rem' }, 
                    minWidth: 0, 
                    padding: { xs: '0 5px', sm: '0 8px' },
                    textTransform: 'none',
                    whiteSpace: 'nowrap'
                  } 
                }}
              >
                <Tab label="Información General" />
                <Tab label={`Tareas (${selectedProyecto.tareas?.length || 0})`} />
                <Tab label={`Documentos (${relatedDocs.length})`} />
                <Tab label={`Facturas (${relatedFacturas.length})`} />
                <Tab label={`Recursos (${selectedProyecto.recursos?.length || 0})`} />
                <Tab label="Estrategia y Contenido" />
              </Tabs>
            </DialogTitle>
            <DialogContent dividers>
              {activeProjectTab === 0 ? (
                <Box sx={{ py: 1 }}>
                  <Typography variant="subtitle2" gutterBottom color="text.secondary">Descripción</Typography>
                  <Typography variant="body1" paragraph>{selectedProyecto.descripcion}</Typography>
                  
                  <Grid container spacing={2}>
                    <Grid item xs={6}>
                      <Typography variant="subtitle2" color="text.secondary">Cliente</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 'bold' }}>{selectedProyecto.clienteNombre}</Typography>
                    </Grid>
                    <Grid item xs={6}>
                      <Typography variant="subtitle2" color="text.secondary">Presupuesto</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 'bold' }}>{formatCOP(selectedProyecto.presupuesto)}</Typography>
                    </Grid>
                    <Grid item xs={12} sx={{ mt: 2 }}>
                      <Paper variant="outlined" sx={{ p: 2, bgcolor: '#f8f9fa' }}>
                        <Typography variant="subtitle2" gutterBottom>💰 Control de Pagos (50/50)</Typography>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                          <Typography variant="caption">Anticipo (50%): {formatCOP(selectedProyecto.presupuesto * 0.5)}</Typography>
                          <Chip 
                            label={selectedProyecto.montoPagado >= (selectedProyecto.presupuesto * 0.5) ? "RECIBIDO" : "PENDIENTE"} 
                            size="small" 
                            color={selectedProyecto.montoPagado >= (selectedProyecto.presupuesto * 0.5) ? "success" : "warning"}
                          />
                        </Box>
                        <TextField
                          label="Monto Recibido"
                          size="small"
                          type="number"
                          fullWidth
                          sx={{ mb: 1, bgcolor: "background.paper" }}
                          onBlur={(e) => handleUpdatePago(selectedProyecto, Number(e.target.value))}
                          defaultValue={selectedProyecto.montoPagado}
                        />
                        <LinearProgress 
                          variant="determinate" 
                          value={(selectedProyecto.montoPagado / selectedProyecto.presupuesto) * 100} 
                          sx={{ height: 10, borderRadius: 5 }}
                        />
                      </Paper>
                    </Grid>
                    <Grid item xs={12} sx={{ mt: 2 }}>
                      <Typography variant="subtitle2" gutterBottom>📋 Onboarding Manual (Acciones Clave)</Typography>
                      {Object.entries(selectedProyecto.onboardingChecklist).map(([key, val]) => (
                        <FormControlLabel
                          key={key}
                          control={
                            <Checkbox 
                              size="small" 
                              checked={Boolean(val)} 
                              onChange={(e) => handleUpdateOnboarding(selectedProyecto, key, e.target.checked)} 
                            />
                          }
                          label={<Typography variant="caption">{key.replace('_', ' ').toUpperCase()}</Typography>}
                        />
                      ))}
                    </Grid>
                  </Grid>
                </Box>
              ) : activeProjectTab === 1 ? (
                <Box sx={{ py: 1 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 'bold' }}>Tareas</Typography>
                    <AddTaskMiniProyecto proyectoId={selectedProyecto.id} onCreated={async () => { await fetchTareas(); }} />
                  </Box>
                  <TareasProyectoList proyectoId={selectedProyecto.id} tareas={tareas} fetchTareas={fetchTareas} />
                </Box>
              ) : activeProjectTab === 2 ? (
                <Box sx={{ py: 1 }}>
                  {loadingRelated ? (
                    <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}><CircularProgress size={24} /></Box>
                  ) : relatedDocs.length === 0 ? (
                    <Alert severity="info">Sin documentos vinculados a este proyecto.</Alert>
                  ) : (
                    <List dense>
                      {relatedDocs.map((doc) => (
                        <ListItem key={doc.id} divider sx={{ border: '1px solid #eee', borderRadius: 2, mb: 1 }}>
                          <ListItemIcon sx={{ minWidth: 36 }}>
                            <FiFileText size={18} color="#1976d2" />
                          </ListItemIcon>
                          <ListItemText
                            primary={<Typography variant="body2" sx={{ fontWeight: 'bold' }}>{doc.titulo}</Typography>}
                            secondary={<Typography variant="caption">{doc.tipo} {doc.url ? `• <a href="${doc.url}" target="_blank" rel="noreferrer">Ver</a>` : ''}</Typography>}
                          />
                          {doc.url && (
                            <IconButton size="small" aria-label="Ver detalle del proyecto" href={doc.url} target="_blank" rel="noreferrer">
                              <ExternalLink size={16} />
                            </IconButton>
                          )}
                        </ListItem>
                      ))}
                    </List>
                  )}
                </Box>
              ) : activeProjectTab === 3 ? (
                <Box sx={{ py: 1 }}>
                  {loadingRelated ? (
                    <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}><CircularProgress size={24} /></Box>
                  ) : relatedFacturas.length === 0 ? (
                    <Alert severity="info">Sin facturas vinculadas a este proyecto.</Alert>
                  ) : (
                    <List dense>
                      {relatedFacturas.map((fac) => (
                        <ListItem key={fac.id} divider sx={{ border: '1px solid #eee', borderRadius: 2, mb: 1 }}>
                          <ListItemIcon sx={{ minWidth: 36 }}>
                            <FiFileText size={18} color="#4caf50" />
                          </ListItemIcon>
                          <ListItemText
                            primary={<Typography variant="body2" sx={{ fontWeight: 'bold' }}>#{fac.numero_factura || fac.id}</Typography>}
                            secondary={
                              <Typography variant="caption">
                                {`Total: $${Number(fac.total || 0).toFixed(0)} • Estado: ${fac.estado || 'Sin estado'} • Vencimiento: ${fac.fecha_vencimiento || 'Sin definir'}`}
                              </Typography>
                            }
                          />
                          <Chip size="small" label={fac.estado || 'Borrador'} color={fac.estado === 'Pagada' ? 'success' : fac.estado === 'Vencida' ? 'error' : 'warning'} />
                        </ListItem>
                      ))}
                    </List>
                  )}
                </Box>
              ) : activeProjectTab === 4 ? (
                <Box sx={{ py: 1 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                    <Typography variant="subtitle2" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Award size={18} color="#e91e63" /> Fase Administrativa Actual
                    </Typography>
                    <Button 
                      variant="outlined" 
                      size="small" 
                      startIcon={generatingPlan ? <CircularProgress size={14} /> : <Zap size={14} />}
                      onClick={handleGenerarPlanIA}
                      disabled={generatingPlan}
                      sx={{ color: '#e91e63', borderColor: '#e91e63' }}
                    >
                      {generatingPlan ? "Generando..." : "Generar Plan con IA"}
                    </Button>
                  </Box>
                  <Box sx={{ display: 'flex', gap: 1, mb: 4, flexWrap: 'wrap' }}>
                    {["propuesta", "contrato", "onboarding", "operacion", "capacitacion", "renovacion"].map((fase) => (
                      <Chip 
                        key={fase}
                        label={fase.toUpperCase()}
                        onClick={() => handleCambiarFase(selectedProyecto, fase as any)}
                        color={selectedProyecto.faseAdministrativa === fase ? "primary" : "default"}
                        variant={selectedProyecto.faseAdministrativa === fase ? "filled" : "outlined"}
                        size="small"
                      />
                    ))}
                  </Box>

                  <Grid container spacing={2}>
                    <Grid item xs={12} md={4}>
                      <Paper variant="outlined" sx={{ p: 2, bgcolor: '#fff5f8' }}>
                        <Typography variant="caption" sx={{ fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                          <Video size={14} /> IDEAS DE REELS
                        </Typography>
                        <List dense>
                          {(selectedProyecto.planContenido?.reels || []).map((idea, i) => {
                            const texto = typeof idea === 'string' ? idea : idea.texto;
                            const completada = typeof idea === 'string' ? false : idea.completada;
                            const responsable = typeof idea === 'string' ? undefined : idea.responsable;
                            return (
                              <ListItem key={i} disableGutters>
                                <ListItemIcon 
                                  sx={{ minWidth: 30, cursor: 'pointer' }} 
                                  onClick={() => handleTogglePlanItem('reels', i)}
                                >
                                  {completada ? <CheckCircle size={16} color="#4caf50" /> : <Play size={16} color="#9e9e9e" />}
                                </ListItemIcon>
                                <ListItemText 
                                  primaryTypographyProps={{
                                    fontSize: '0.75rem',
                                    sx: { 
                                      textDecoration: completada ? 'line-through' : 'none',
                                      color: completada ? 'text.disabled' : 'text.primary'
                                    }
                                  }} 
                                  primary={texto}
                                  secondary={responsable ? `Encargado: ${responsable}` : undefined}
                                  secondaryTypographyProps={{ fontSize: '0.65rem' }}
                                />
                              </ListItem>
                            );
                          })}
                          {(!selectedProyecto.planContenido?.reels || selectedProyecto.planContenido.reels.length === 0) && (
                            <ListItem disableGutters><ListItemText primaryTypographyProps={{fontSize: '0.75rem'}} primary="• Pendiente por definir" /></ListItem>
                          )}
                        </List>
                      </Paper>
                    </Grid>
                    <Grid item xs={12} md={4}>
                      <Paper variant="outlined" sx={{ p: 2, bgcolor: '#f0f7ff' }}>
                        <Typography variant="caption" sx={{ fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                          <Camera size={14} /> IDEAS STORIES
                        </Typography>
                        <List dense>
                          {(selectedProyecto.planContenido?.stories || []).map((idea, i) => {
                            const texto = typeof idea === 'string' ? idea : idea.texto;
                            const completada = typeof idea === 'string' ? false : idea.completada;
                            return (
                              <ListItem key={i} disableGutters>
                                <ListItemIcon 
                                  sx={{ minWidth: 30, cursor: 'pointer' }} 
                                  onClick={() => handleTogglePlanItem('stories', i)}
                                >
                                  {completada ? <CheckCircle size={16} color="#4caf50" /> : <Play size={16} color="#9e9e9e" />}
                                </ListItemIcon>
                                <ListItemText 
                                  primaryTypographyProps={{
                                    fontSize: '0.75rem',
                                    sx: { 
                                      textDecoration: completada ? 'line-through' : 'none',
                                      color: completada ? 'text.disabled' : 'text.primary'
                                    }
                                  }} 
                                  primary={texto} 
                                />
                              </ListItem>
                            );
                          })}
                          {(!selectedProyecto.planContenido?.stories || selectedProyecto.planContenido.stories.length === 0) && (
                            <ListItem disableGutters><ListItemText primaryTypographyProps={{fontSize: '0.75rem'}} primary="• 5 diarias según estrategia" /></ListItem>
                          )}
                        </List>
                      </Paper>
                    </Grid>
                    <Grid item xs={12} md={4}>
                      <Paper variant="outlined" sx={{ p: 2, bgcolor: '#f6ffed' }}>
                        <Typography variant="caption" sx={{ fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                          <Zap size={14} /> VIDEOS PAUTA
                        </Typography>
                        <List dense>
                          {(selectedProyecto.planContenido?.pauta || []).map((idea, i) => {
                            const texto = typeof idea === 'string' ? idea : idea.texto;
                            const completada = typeof idea === 'string' ? false : idea.completada;
                            return (
                              <ListItem key={i} disableGutters>
                                <ListItemIcon 
                                  sx={{ minWidth: 30, cursor: 'pointer' }} 
                                  onClick={() => handleTogglePlanItem('pauta', i)}
                                >
                                  {completada ? <CheckCircle size={16} color="#4caf50" /> : <Play size={16} color="#9e9e9e" />}
                                </ListItemIcon>
                                <ListItemText 
                                  primaryTypographyProps={{
                                    fontSize: '0.75rem',
                                    sx: { 
                                      textDecoration: completada ? 'line-through' : 'none',
                                      color: completada ? 'text.disabled' : 'text.primary'
                                    }
                                  }} 
                                  primary={texto} 
                                />
                              </ListItem>
                            );
                          })}
                          {(!selectedProyecto.planContenido?.pauta || selectedProyecto.planContenido.pauta.length === 0) && (
                            <ListItem disableGutters><ListItemText primaryTypographyProps={{fontSize: '0.75rem'}} primary="• Gancho + Beneficio + CTA" /></ListItem>
                          )}
                        </List>
                      </Paper>
                    </Grid>
                  </Grid>
                </Box>
              ) : (
                /* PESTAÑA DE RECURSOS (GOOGLE INTEGRATION) */
                <Box sx={{ py: 1 }}>
                  <Typography variant="caption" sx={{ mb: 2, display: 'block', color: 'text.secondary' }}>
                    Vincula carpetas de Drive, Hojas de Cálculo o Calendarios para este proyecto.
                  </Typography>
                  
                  <Stack spacing={1.5} sx={{ mb: 3 }}>
                    <TextField 
                      size="small" 
                      fullWidth 
                      label="Nombre del recurso (Ej: Estrategia SEO)" 
                      value={nuevoRecursoNombre}
                      onChange={(e) => setNuevoRecursoNombre(e.target.value)}
                    />
                    <Box sx={{ display: 'flex', gap: 1 }}>
                      <TextField 
                        size="small" 
                        fullWidth 
                        placeholder="Pegar enlace de Google Drive/Sheet/Calendar..." 
                        value={nuevoRecursoUrl}
                        onChange={(e) => setNuevoRecursoUrl(e.target.value)}
                      />
                    </Box>
                    <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center' }}>
                      <Button size="small" variant="outlined" onClick={() => handleAddRecurso('drive')} startIcon={<Folder size={14}/>}>Drive</Button>
                      <Button size="small" variant="outlined" onClick={() => handleAddRecurso('sheet')} startIcon={<Layout size={14}/>}>Sheet</Button>
                      <Button size="small" variant="outlined" onClick={() => handleAddRecurso('calendar')} startIcon={<Calendar size={14}/>}>Calendar</Button>
                      <Button size="small" variant="outlined" onClick={() => handleAddRecurso('doc')} startIcon={<FileText size={14}/>}>Doc</Button>
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'center', mt: 1 }}>
                      <Button 
                        size="small" 
                        variant="contained" 
                        startIcon={<FileCheck size={14}/>}
                        onClick={() => {
                          setNuevoRecursoNombre("Documento Identidad Digital");
                          setNuevoRecursoUrl("https://docs.google.com/document/u/0/"); // Aquí puedes poner el link a tu carpeta de plantillas
                        }}
                        sx={{ 
                          fontSize: '0.65rem', 
                          bgcolor: '#daa520', 
                          '&:hover': { bgcolor: '#b8860b' } 
                        }}
                      >
                        Cargar Acceso Identidad Digital
                      </Button>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<FileText size={14}/>}
                        onClick={() => selectedProyecto && handleExportProjectToCSV(selectedProyecto)}
                        sx={{
                          ml: 1,
                        }}
                      >
                        Exportar a Google Sheets
                      </Button>
                    </Box>
                  </Stack>

                  <Divider sx={{ my: 2 }} />

                  <List dense>
                    {(selectedProyecto.recursos || []).length === 0 ? (
                      <Typography variant="body2" color="text.secondary" align="center" sx={{ py: 2 }}>
                        No hay enlaces vinculados.
                      </Typography>
                    ) : (
                      selectedProyecto.recursos.map((recurso) => (
                        <ListItem 
                          key={recurso.id} 
                          sx={{ 
                            border: '1px solid #eee', 
                            borderRadius: 2, 
                            mb: 1,
                            '&:hover': { bgcolor: '#f5f5f5' }
                          }}
                        >
                          <ListItemIcon sx={{ minWidth: 40 }}>
                            {recurso.tipo === 'drive' ? <Folder size={18} color="#FBBC04"/> : 
                             recurso.tipo === 'sheet' ? <Layout size={18} color="#0F9D58"/> : 
                             recurso.tipo === 'calendar' ? <Calendar size={18} color="#4285F4"/> :
                             <ExternalLink size={18} color="#EA4335"/>}
                          </ListItemIcon>
                          <ListItemText 
                            primary={<Typography variant="body2" sx={{ fontWeight: 'bold' }}>{recurso.nombre}</Typography>}
                            secondary={<Typography variant="caption" noWrap sx={{ display: 'block', maxWidth: 200 }}>{recurso.url}</Typography>}
                          />
                          <ListItemSecondaryAction>
                            <IconButton 
                              size="small" 
                              component="a" 
                              href={recurso.url} 
                              target="_blank"
                              sx={{ mr: 1, color: 'primary.main' }}
                            >
                              <ExternalLink size={16} />
                            </IconButton>
                            <IconButton size="small" aria-label="Ver detalle del proyecto" color="error" onClick={() => handleDeleteRecurso(recurso.id)}><Trash2 size={16} /></IconButton>
                          </ListItemSecondaryAction>
                        </ListItem>
                      ))
                    )}
                  </List>
                </Box>
              )}
            </DialogContent>
          </>
        )}
      </Dialog>

      {/* Modal de Vista Previa de Email de Cierre */}
      <Dialog open={openPreviewEmailModal} onClose={() => setOpenPreviewEmailModal(false)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, bgcolor: '#f0f7ff' }}>
          <Mail color="#2196f3" />
          Vista Previa: Email de Cierre y Encuesta
        </DialogTitle>
        <DialogContent dividers>
          {previewEmailContent ? (
            <Box>
              <Typography variant="subtitle2" color="primary" gutterBottom>Asunto:</Typography>
              <Paper variant="outlined" sx={{ p: 2, mb: 3, bgcolor: "background.default" }}>
                <Typography variant="body1" sx={{ fontWeight: 'bold' }}>{previewEmailContent.asunto}</Typography>
              </Paper>
              
              <Typography variant="subtitle2" color="primary" gutterBottom>Cuerpo del Mensaje:</Typography>
              <Paper variant="outlined" sx={{ p: 3, bgcolor: "background.paper", minHeight: 200 }}>
                <Typography variant="body1" sx={{ whiteSpace: 'pre-wrap' }}>
                  {previewEmailContent.cuerpo}
                </Typography>
              </Paper>
              
              <Box sx={{ mt: 2, p: 2, bgcolor: '#fffde7', borderRadius: 1, border: '1px solid #ffd600' }}>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Zap size={14} /> La IA ha incluido automáticamente una sección de <strong>Encuesta de Satisfacción</strong> y una mención a la reseña de Google.
                </Typography>
              </Box>
            </Box>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', py: 4 }}>
              <CircularProgress size={30} sx={{ mb: 2 }} />
              <Typography>Redactando email de cierre con IA...</Typography>
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button onClick={() => setOpenPreviewEmailModal(false)} variant="outlined">Cancelar</Button>
          <Button 
            variant="contained" 
            onClick={handleEnviarEmailCierre}
            disabled={sendingEmail || !previewEmailContent}
            startIcon={sendingEmail ? <CircularProgress size={16} color="inherit" /> : <Send />}
          >
            Enviar Email al Cliente
          </Button>
        </DialogActions>
      </Dialog>
    <ConfirmDialog
      open={!!deleteTarget}
      mensaje={`¿Eliminar el proyecto "${deleteTarget?.nombre || ''}"? Esta acción no se puede deshacer.`}
      onConfirm={confirmDelete}
      onCancel={() => setDeleteTarget(null)}
    />

    </Box>
  );
}