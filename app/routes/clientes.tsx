// @ts-nocheck
import { useState, useEffect, useMemo } from "react";
import { CompactStatCard } from "../components/CompactStatCard";
import {
  Box, Typography, Paper, Grid,
  Button, Chip, TextField, InputAdornment, FormControl, InputLabel, Select, MenuItem, Pagination, Checkbox,
  Dialog, DialogTitle, DialogContent, DialogActions, IconButton, Alert, Snackbar, Tooltip, keyframes,
  Card, CardContent, Drawer, Divider, useTheme, useMediaQuery, Skeleton, Tabs, Tab, Stack, ToggleButton, ToggleButtonGroup
} from "@mui/material"; // Importaciones de Material-UI

// Animación de pulso con colores de la agencia
export const pulseAgency = keyframes`
  0% { opacity: 1; background-color: rgba(233, 30, 99, 0.12); }
  50% { opacity: 0.6; background-color: rgba(156, 39, 176, 0.2); }
  100% { opacity: 1; background-color: rgba(233, 30, 99, 0.12); }
`;

const skeletonAgencyStyle = {
  borderRadius: 2,
  animation: `${pulseAgency} 2s ease-in-out infinite`,
  border: '1px solid rgba(233, 30, 99, 0.05)'
};
import DOMPurify from 'dompurify';
import { FiSearch, FiPlus, FiEdit, FiTrash2, FiFilter, FiCalendar, FiX, FiUsers, FiPhone, FiMail, FiFileText, FiDownload, FiEye, FiMessageSquare, FiStar, FiBriefcase, FiTarget, FiCamera, FiSend } from "react-icons/fi";
import { clientesService } from "../services/supabase";
import { useCRMStore } from "../store/useCRMStore";
import { BRAND } from "../theme";
import { SupabaseStatus } from "../components/SupabaseTest";
import { format } from "date-fns";
import { EmptyState } from "../components/EmptyState";
import { ListToolbar } from "../components/ListToolbar";
import { CompactTable } from "../components/CompactTable";
import { useLocation } from "react-router";
import { globalSnack } from "../components/GlobalSnackbar";
import ScannerTarjetas from "../components/ScannerTarjetas";
import ConfirmDialog from "../components/ConfirmDialog";
import { enviarPropuestaWhatsApp } from "../services/outboundService";
import { guardarClienteTarjeta, buscarDuplicado, ejecutarAccionTarjeta } from "../services/scannerActionsService";
import HistorialCliente from "../components/HistorialCliente";
import AlertasPanel from "../components/AlertasPanel";
import type { Cliente } from "../types/crm";

const isLeadFrio = (fechaStr: string) => {
  const fecha = new Date(fechaStr);
  const hoy = new Date();
  const diferenciaDias = Math.floor((hoy.getTime() - fecha.getTime()) / (1000 * 3600 * 24));
  return diferenciaDias > 5;
};

export function meta() {
  return [
    { title: "Clientes | CRM Agencia" },
    { name: "description", content: "Gestión de clientes" },
  ];
}

export default function Clientes() {
  const clientes = useCRMStore((s) => s.clientes);
  const fetchClientes = useCRMStore((s) => s.fetchClientes);
  const fetchProyectos = useCRMStore((s) => s.fetchProyectos);
  const fetchOportunidades = useCRMStore((s) => s.fetchOportunidades);
  const fetchTareas = useCRMStore((s) => s.fetchTareas);
  const proyectos = useCRMStore((s) => s.proyectos);
  const oportunidades = useCRMStore((s) => s.oportunidades);
  const storeTareas = useCRMStore((s) => s.tareas);
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterEstado, setFilterEstado] = useState<string>(""); // eslint-disable-line @typescript-eslint/no-unused-vars
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' | 'info' | 'warning' }>({ open: false, message: '', severity: 'info' });
  const [deleteTarget, setDeleteTarget] = useState<Cliente | null>(null);
  
  // Estados para filtros y paginación
  const [searchTerm, setSearchTerm] = useState("");
  const [estadoFilter, setEstadoFilter] = useState("all");
  const [industriaFilter, setIndustriaFilter] = useState("all");
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [historialCliente, setHistorialCliente] = useState<Cliente | null>(null);
  const [canal, setCanal] = useState<'whatsapp' | 'email' | 'ambos'>('ambos');
  const [propuestaBusy, setPropuestaBusy] = useState<number | string | null>(null);
  
  // Modales de Detalle e Historial
  const [selectedClient, setSelectedClient] = useState<Cliente | null>(null);
  const [detailTab, setDetailTab] = useState(0);
  const [relatedProyectos, setRelatedProyectos] = useState<any[]>([]);
  const [relatedOportunidades, setRelatedOportunidades] = useState<any[]>([]);
  const [relatedTareas, setRelatedTareas] = useState<any[]>([]);
  
  // Estados para el modal
  const [openModal, setOpenModal] = useState(false);
  const [editingClient, setEditingClient] = useState<Cliente | null>(null);
  const [saving, setSaving] = useState(false);

  // Estado del formulario
  const [formData, setFormData] = useState({
    nombre: "",
    email: "",
    telefono: "",
    empresa: "",
    nicho: "",
    origen: "",
    dolores: "",
    necesidades: "",
    intereses: "",
    estado: "Activo" as "Activo" | "Inactivo",
    ultimaInteraccion: new Date().toISOString().split('T')[0],
    nit: "",
    razonSocial: "",
    representanteLegal: "",
    fechaConstitucion: "",
    camaraComercio: "",
    camaraComercioUrl: "",
    notasLegales: ""
  });

  const location = useLocation();

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('action') === 'new') {
      handleOpenModal();
    }
  }, [location]);

  // Cargar clientes desde Supabase  
  const loadClientes = async () => {
    try {
      setLoading(true);
      setError(null);
      await fetchClientes();
    } catch (err: any) {
      setError("Error al cargar clientes: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  // Cargar al montar el componente
  useEffect(() => {
    loadClientes();
  }, []);

  const filteredClientes = useMemo(() => {
    return clientes.filter(cliente => {
      const matchesSearch = cliente.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           cliente.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           cliente.telefono?.includes(searchTerm) ||
                           cliente.empresa?.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesEstado = estadoFilter === "all" || cliente.estado === estadoFilter;
      const matchesIndustria = industriaFilter === "all" || cliente.nicho === industriaFilter;
      return matchesSearch && matchesEstado && matchesIndustria;
    });
  }, [clientes, searchTerm, estadoFilter, industriaFilter]);

  const handleSelectOne = (id: number) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
  };

  const [page, setPage] = useState(1);
  const pageSize = 10;
  const totalPages = useMemo(() => Math.ceil(filteredClientes.length / pageSize) || 1, [filteredClientes.length]);

  const [documentoUrl, setDocumentoUrl] = useState<string | null>(null);

  const paginatedClientes = useMemo(() => {
    return filteredClientes.slice(
      (page - 1) * pageSize,
      page * pageSize
    );
  }, [filteredClientes, page, pageSize]);

  const clientesActivos = useMemo(() => clientes.filter(c => c.estado === "Activo").length, [clientes]);
  const clientesInactivos = useMemo(() => clientes.filter(c => c.estado === "Inactivo").length, [clientes]);
  const clientesNuevosEsteMes = useMemo(() => {
    return clientes.filter(c => {
      const created = new Date(c.createdAt);
      const now = new Date();
      return created.getMonth() === now.getMonth() && created.getFullYear() === now.getFullYear();
    }).length;
  }, [clientes]);

  const getEstadoColor = (estado: string) => {
    return estado === "Activo" ? "success" : "error";
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return "Sin interacción";
    try {
      return format(new Date(dateString), "dd/MM/yyyy");
    } catch {
      return dateString;
    }
  };

  const handlePageChange = (_event: React.ChangeEvent<unknown>, value: number) => {
    setPage(value);
  };
  
  // Abrir modal para nuevo cliente
  const handleOpenModal = () => {
    setEditingClient(null);
    setFormData({
      nombre: "",
      email: "",
      telefono: "",
      empresa: "",
      nicho: "",
      origen: "",
      dolores: "",
      necesidades: "",
      intereses: "",
      estado: "Activo",
      ultimaInteraccion: new Date().toISOString().split('T')[0],
      nit: "", razonSocial: "", representanteLegal: "", fechaConstitucion: "", camaraComercio: "", camaraComercioUrl: "", notasLegales: ""
    });
    setOpenModal(true);
  };
  
  // Abrir modal para editar
  const handleEdit = (cliente: Cliente) => {
    setEditingClient(cliente);
    setFormData({
      nombre: cliente.nombre || "",
      email: cliente.email || "",
      telefono: cliente.telefono || "",
      empresa: cliente.empresa || "",
      nicho: cliente.nicho || "",
      origen: cliente.origen || "",
      dolores: cliente.dolores || "",
      necesidades: cliente.necesidades || "",
      intereses: cliente.intereses || "",
      estado: (cliente.estado || "Activo") as "Activo" | "Inactivo",
      ultimaInteraccion: cliente.ultima_interaccion || "",
      nit: (cliente as any).nit || "",
      razonSocial: (cliente as any).razon_social || "",
      representanteLegal: (cliente as any).representante_legal || "",
      fechaConstitucion: (cliente as any).fecha_constitucion || "",
      camaraComercio: (cliente as any).camara_comercio || "",
      camaraComercioUrl: (cliente as any).camara_comercio_url || "",
      notasLegales: (cliente as any).notas_legales || ""
    });
    setOpenModal(true);
  };
  
  // Cerrar modal
  const handleCloseModal = () => {
    setOpenModal(false);
    setEditingClient(null);
  };
  
  // Guardar cliente en Supabase
  const handleSave = async () => {
    if (!formData.nombre || !formData.email) {
      setSnackbar({ open: true, message: "Nombre y email son obligatorios", severity: "error" });
      return;
    }
    
    // Validar email con regex más robusta
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(formData.email)) {
      setSnackbar({ open: true, message: "Email inválido", severity: "error" });
      return;
    }
    
    // Validar teléfono si se proporciona (debe tener al menos 7 dígitos)
    if (formData.telefono && !/\d{7,}/.test(formData.telefono.replace(/\D/g, ''))) {
      setSnackbar({ open: true, message: "Teléfono debe tener al menos 7 dígitos", severity: "error" });
      return;
    }

    // Detección de duplicados al crear (no aplica al editar)
    if (!editingClient) {
      const emailNorm = formData.email.trim().toLowerCase();
      // Normaliza a los últimos 10 dígitos para ignorar indicativos (+57, 57, etc.)
      const normTel10 = (t?: string) => {
        const d = String(t || '').replace(/\D/g, '');
        return d.length > 10 ? d.slice(-10) : d;
      };
      const telNorm = normTel10(formData.telefono);
      const duplicado = (clientes || []).find((c: any) => {
        const mismoEmail = emailNorm && String(c.email || '').trim().toLowerCase() === emailNorm;
        const mismoTel = telNorm.length >= 7 && normTel10(c.telefono) === telNorm;
        return mismoEmail || mismoTel;
      });
      if (duplicado) {
        setSnackbar({
          open: true,
          message: `Ya existe un cliente con ese email o teléfono: ${duplicado.nombre}. Edítalo en lugar de crear uno nuevo.`,
          severity: "warning",
        });
        return;
      }
    }

    setSaving(true);
    try {
      // Sanitizar inputs
      const sanitizedData = {
        nombre: DOMPurify.sanitize(formData.nombre),
        email: DOMPurify.sanitize(formData.email),
        telefono: DOMPurify.sanitize(formData.telefono || ""),
        empresa: DOMPurify.sanitize(formData.empresa || ""),
        estado: formData.estado || "Activo",
        ultima_interaccion: formData.ultimaInteraccion || "",
        nit: DOMPurify.sanitize(formData.nit || ""),
        razon_social: DOMPurify.sanitize(formData.razonSocial || ""),
        representante_legal: DOMPurify.sanitize(formData.representanteLegal || ""),
        fecha_constitucion: formData.fechaConstitucion || null,
        camara_comercio: DOMPurify.sanitize(formData.camaraComercio || ""),
        camara_comercio_url: DOMPurify.sanitize(formData.camaraComercioUrl || ""),
        notas_legales: DOMPurify.sanitize(formData.notasLegales || "")
      };
      
      try {
        if (editingClient) {
          // Actualizar cliente existente
          await clientesService.update(editingClient.id || 0, sanitizedData);
        } else {
          // Crear nuevo cliente
          await clientesService.create(sanitizedData);
        }
      } catch (dbErr: any) {
        // Si fallan columnas extendidas que no existen físicamente en la DB, reintentar en modo compatibilidad
        if (dbErr.message?.includes("column") || dbErr.message?.includes("schema") || dbErr.message?.includes("cache")) {
                    
          // Modo compatibilidad: Combinamos nombre + empresa en el campo nombre, y omitimos las columnas extendidas
          const compatName = formData.empresa ? `${DOMPurify.sanitize(formData.nombre)} - ${DOMPurify.sanitize(formData.empresa)}` : DOMPurify.sanitize(formData.nombre);
          const compatData = {
            nombre: compatName,
            email: DOMPurify.sanitize(formData.email),
            telefono: DOMPurify.sanitize(formData.telefono || ''),
            estado: formData.estado,
            ultima_interaccion: formData.ultimaInteraccion
          };
          
          if (editingClient) {
            await clientesService.update(editingClient.id || 0, compatData);
          } else {
            await clientesService.create(compatData);
          }
          
          if (typeof window !== "undefined") localStorage.setItem("crm_compat_mode", "true");
        } else {
          throw dbErr;
        }
      }
      
      setSnackbar({ 
        open: true, 
        message: editingClient ? "Cliente actualizado correctamente" : "Cliente creado correctamente", 
        severity: "success" 
      });
      await loadClientes(); // Recargar lista
      handleCloseModal();
    } catch (err: any) {
      setSnackbar({ open: true, message: "Error al guardar: " + err.message, severity: "error" });
    } finally {
      setSaving(false);
    }
  };
  
  // Eliminar cliente — confirmación con Dialog MUI (no confirm() nativo)
  const handleDelete = (cliente: Cliente) => setDeleteTarget(cliente);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await clientesService.delete(deleteTarget.id || 0);
      await loadClientes();
      setSnackbar({ open: true, message: "Cliente eliminado correctamente", severity: "success" });
    } catch (err: any) {
      setSnackbar({ open: true, message: "Error al eliminar: " + err.message, severity: "error" });
    } finally {
      setDeleteTarget(null);
    }
  };
  
  const handleCloseSnackbar = () => {
    setSnackbar({ ...snackbar, open: false });
  };

  // --- Documentos: generar y ver ---
  const generarDocumentoCliente = async (cliente: Cliente) => {
    try {
      const { generarYGuardarDocumento } = await import("../services/docsHelper");
      const res = await generarYGuardarDocumento("propuesta", {
        id: cliente.id,
        cliente_id: cliente.id,
        nombre: cliente.nombre,
        descripcion: cliente.empresa || cliente.nicho || "Cliente sin descripción",
        email: cliente.email,
        telefono: cliente.telefono,
        estado: "Activo",
        fechaInicio: cliente.ultima_interaccion || new Date().toISOString().split("T")[0],
      });
      if (res.ok) {
        setDocumentoUrl(res.url);
        globalSnack.show(`Documento de "${cliente.nombre}" generado.`, "success");
      } else {
        globalSnack.show(res.error || "Error generando documento", "error");
      }
    } catch (err: any) {
      globalSnack.show(err.message || "Error generando documento", "error");
    }
  };

  const handleEnviarPropuesta = async (cliente: Cliente) => {
    if (!cliente.telefono) {
      globalSnack.show('El cliente no tiene teléfono para enviar WhatsApp.', 'warning');
      return;
    }
    setPropuestaBusy(cliente.id);
    try {
      const res = await enviarPropuestaWhatsApp(cliente as any, {
        servicio: cliente.nicho || cliente.empresa || 'nuestros servicios',
        agente: 'el equipo',
        canal,
      });
      if (res.ok) {
        globalSnack.show(`Propuesta en cola para ${cliente.nombre}. n8n la envía por WhatsApp.`, 'success');
      } else {
        globalSnack.show(res.error || 'No se pudo encolar la propuesta', 'error');
      }
    } catch (e: any) {
      globalSnack.show(e?.message || 'Error enviando propuesta', 'error');
    } finally {
      setPropuestaBusy(null);
    }
  };

  const verDocumentoCliente = (cliente: Cliente) => {
    const url = (cliente as any).url_documento || documentoUrl;
    if (!url) {
      globalSnack.show("Primero genera el documento", "warning");
      return;
    }
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleViewDetails = async (cliente: Cliente) => {
    setSelectedClient(cliente);
    setDetailTab(0);
    try {
      await Promise.all([
        fetchProyectos(),
        fetchOportunidades(),
        fetchTareas(),
      ]);
      const clienteId = String(cliente.id);
      setRelatedProyectos(proyectos.filter((x: any) => String(x.clienteId) === clienteId || String(x.cliente_id) === clienteId));
      setRelatedOportunidades(oportunidades.filter((x: any) => String(x.cliente_id) === clienteId));
      setRelatedTareas(storeTareas.filter((x: any) => String(x.cliente_id) === clienteId));
    } catch (e) {
      setRelatedProyectos([]);
      setRelatedOportunidades([]);
      setRelatedTareas([]);
    }
  };

  const handleCall = (cliente: Cliente) => {
    if (cliente.telefono) {
      if (typeof window !== "undefined") window.open(`tel:${cliente.telefono}`, '_self');
    } else {
      setSnackbar({ 
        open: true, 
        message: `${cliente.nombre} no tiene teléfono registrado`, 
        severity: "warning" 
      });
    }
  };

  const handleEmail = (cliente: Cliente) => {
    if (cliente.email) {
      if (typeof window !== "undefined") window.open(`mailto:${cliente.email}?subject=Contacto desde DESEO DIGITAL`, '_blank');
    } else {
      setSnackbar({ 
        open: true, 
        message: `${cliente.nombre} no tiene email registrado`, 
        severity: "warning" 
      });
    }
  };

  const handleMessage = (cliente: Cliente) => {
    setSnackbar({ 
      open: true, 
      message: `Abriendo chat con ${cliente.nombre}`, 
      severity: "info" 
    });
  };

  const handleHistory = (cliente: Cliente) => {
    setHistorialCliente(cliente);
  };

  const handleToggleFavorite = async (cliente: Cliente) => {
    const updatedFav = !cliente.favorito;
    
    setSnackbar({ 
      open: true, 
      message: updatedFav ? 'Agregado a favoritos ⭐' : 'Eliminado de favoritos', 
      severity: "success" 
    });

    try {
      await clientesService.update(cliente.id || 0, { favorito: updatedFav });
      const current = useCRMStore.getState().clientes;
      useCRMStore.setState({ clientes: current.map((c: any) => c.id === cliente.id ? { ...c, favorito: updatedFav } : c) });
    } catch (err: any) {
      setSnackbar({ 
        open: true, 
        message: 'Error al actualizar favoritos: ' + err.message, 
        severity: "error" 
      });
    }
  };

  const handleExportCSV = () => {
    const csvContent = [
      ['ID', 'Nombre', 'Email', 'Teléfono', 'Estado', 'Última Interacción', 'Favorito'],
      ...clientes.map(cliente => [
        cliente.id,
        cliente.nombre,
        cliente.email,
        cliente.telefono || '',
        cliente.estado,
        cliente.ultima_interaccion,
        cliente.favorito ? 'Sí' : 'No'
      ])
    ].map(row => row.join(',')).join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `clientes_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    setSnackbar({
      open: true,
      message: 'Clientes exportados a CSV. Abre Google Sheets, ve a Archivo > Importar > Subir y selecciona el archivo CSV.',
      severity: "success"
    });
  };

  const handleScannerAction = async (d: any, action: 'propuesta' | 'cotizacion' | 'factura' | 'whatsapp' | 'llamar', canal: 'whatsapp' | 'email' | 'ambos' = 'whatsapp') => {
    try {
      const existente = await buscarDuplicado(d);
      const { cliente } = existente ? { cliente: existente } : await guardarClienteTarjeta(d);
      const res = await ejecutarAccionTarjeta(cliente, d, action, canal);
      globalSnack.show(res.mensaje, res.ok ? 'success' : 'error');
      loadClientes();
    } catch (e: any) {
      globalSnack.show(e?.message || 'Error en acción de tarjeta', 'error');
    }
  };

  return (
    <Box sx={{ p: { xs: 1, sm: 1.5, md: 2 } }}>
      {/* Indicador de conexión a Supabase */}
      <SupabaseStatus />
      <AlertasPanel />
        
      <ListToolbar
        title="Clientes"
        onCreate={handleOpenModal}
        onRefresh={loadClientes}
        onSearch={setSearchTerm}
        onExport={handleExportCSV}
        searchPlaceholder="Buscar cliente..."
        extra={<Button size="small" startIcon={<FiSearch size={14} />} onClick={() => setIsFilterDrawerOpen(true)}>Filtros</Button>}
      />
      {selectedIds.length > 0 && (
        <Paper
          elevation={4}
          sx={{
            p: 1.5,
            mb: 2,
            bgcolor: '#1a237e',
            color: 'white',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderRadius: 2,
            position: 'sticky',
            top: 10,
            zIndex: 10
          }}
        >
          <Typography variant="subtitle2" sx={{ fontWeight: 'bold' }}>
            {selectedIds.length} seleccionados
          </Typography>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button 
              variant="contained" 
              size="small" 
              startIcon={<FiMail />} 
              onClick={() => handleEmail({ email: clientes.filter(c => selectedIds.includes(c.id)).map(c => c.email).join(',') } as any)}
              sx={{ bgcolor: BRAND.secondary }}
            >
              Gmail
            </Button>
            <Button 
              variant="contained" 
              size="small" 
              startIcon={<FiMessageSquare />} 
              onClick={() => handleMessage({ nombre: 'Grupo Seleccionado' } as any)}
              sx={{ bgcolor: BRAND.success }}
            >
              WhatsApp
            </Button>
            <Button variant="outlined" size="small" onClick={() => setSelectedIds([])} sx={{ color: 'white', borderColor: 'white' }}>
              Cancelar
            </Button>
          </Box>
        </Paper>
      )}

      {/* KPI compacto */}
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0,1fr))", sm: "repeat(auto-fit, minmax(132px, 1fr))" }, gap: { xs: 0.5, sm: 1 }, mb: { xs: 1, sm: 1.5 } }}>
        <CompactStatCard title="Total" value={loading ? "..." : clientes.length} subtitle="En BD" icon={null} color="primary" />
        <CompactStatCard title="Activos" value={clientesActivos} subtitle="Activos" icon={null} color="success" />
        <CompactStatCard title="Inactivos" value={clientesInactivos} subtitle="Inactivos" icon={null} color="error" />
        <CompactStatCard title="Nuevos" value={clientesNuevosEsteMes} subtitle="Este mes" icon={null} color="warning" />
      </Box>

      {/* Filtros y Búsqueda - Responsive */}
      <Paper sx={{ 
        p: { xs: 1.5, sm: 2 }, 
        mb: { xs: 1, sm: 1.5 },
        borderRadius: 2
      }}>
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: { xs: 1, sm: 1.5 }, flexDirection: { xs: "column", sm: "row" }, gap: { xs: 1, sm: 0 } }}>
          <Typography variant="h6" sx={{ fontWeight: "bold", fontSize: { xs: '1rem', sm: '1.1rem' } }}>
            Lista ({filteredClientes.length})
          </Typography>
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", justifyContent: { xs: "stretch", sm: "flex-end" } }}>
            <Button 
              variant="outlined" 
              size="small"
              startIcon={<FiFilter size={14} />}
              onClick={() => setIsFilterDrawerOpen(true)}
            >
              Filtros
            </Button>
            <Button 
              variant="outlined" 
              size="small"
              startIcon={<FiDownload size={14} />}
              onClick={handleExportCSV}
            >
              Exportar
            </Button>
            <Button 
              size="small"
              variant="contained" 
              startIcon={<FiPlus size={16} />} 
              onClick={handleOpenModal}
              sx={{ backgroundColor: "#e91e63", whiteSpace: "nowrap", '&:hover': { backgroundColor: "#c2185b" } }}
            >
              Nuevo
            </Button>
            <Button
              size="small"
              variant="outlined"
              startIcon={<FiCamera size={14} />}
              onClick={() => setScannerOpen(true)}
            >
              Escanear tarjeta
            </Button>
          </Box>
        </Box>

        {/* Desktop inline search */}
        {!isMobile && (
          <Box sx={{ display: "flex", gap: 2, mb: 3 }}>
            <Box sx={{ flex: 1 }}>
              <TextField
                fullWidth
                placeholder="Buscar por nombre, email o teléfono..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                InputProps={{ startAdornment: <InputAdornment position="start"><FiSearch /></InputAdornment> }}
              />
            </Box>
          </Box>
        )}

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        {loading && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {[...Array(5)].map((_, i) => (
              isMobile ? (
                <Card key={i} sx={{ p: 2, borderRadius: 3 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                    <Skeleton variant="circular" width={45} height={45} sx={skeletonAgencyStyle} />
                    <Box sx={{ flex: 1 }}>
                      <Skeleton width="60%" height={24} sx={{ ...skeletonAgencyStyle, mb: 0.5 }} />
                      <Skeleton width="40%" height={18} sx={skeletonAgencyStyle} />
                    </Box>
                  </Box>
                  <Box sx={{ mt: 2, display: 'flex', gap: 1 }}>
                    <Skeleton variant="rounded" width={80} height={20} sx={skeletonAgencyStyle} />
                    <Skeleton variant="rounded" width={100} height={20} sx={skeletonAgencyStyle} />
                  </Box>
                  <Box sx={{ mt: 3, display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                    <Skeleton variant="circular" width={32} height={32} sx={skeletonAgencyStyle} />
                    <Skeleton variant="circular" width={32} height={32} sx={skeletonAgencyStyle} />
                    <Skeleton variant="circular" width={32} height={32} sx={skeletonAgencyStyle} />
                  </Box>
                </Card>
              ) : (
                <Paper key={i} sx={{ 
                  p: 2, 
                  display: 'flex', 
                  gap: 3, 
                  alignItems: 'center', 
                  borderRadius: 0, 
                  borderBottom: '1px solid', 
                  borderColor: 'divider',
                  bgcolor: 'transparent'
                }}>
                  <Skeleton variant="rectangular" width={20} height={20} sx={skeletonAgencyStyle} />
                  <Skeleton width="25%" height={20} sx={skeletonAgencyStyle} />
                  <Skeleton width="20%" height={20} sx={skeletonAgencyStyle} />
                  <Skeleton width="15%" height={20} sx={skeletonAgencyStyle} />
                  <Skeleton width="10%" height={25} sx={{ ...skeletonAgencyStyle, borderRadius: 4 }} />
                  <Skeleton width="15%" height={20} sx={skeletonAgencyStyle} />
                  <Box sx={{ flex: 1, display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                    <Skeleton variant="circular" width={28} height={28} sx={skeletonAgencyStyle} />
                    <Skeleton variant="circular" width={28} height={28} sx={skeletonAgencyStyle} />
                    <Skeleton variant="circular" width={28} height={28} sx={skeletonAgencyStyle} />
                  </Box>
                </Paper>
              )
            ))}
          </Box>
        )}

        {!loading && !error && (
          isMobile ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {paginatedClientes.map((cliente) => (
              <Card key={cliente.id} sx={{ borderRadius: 2, boxShadow: 1 }}>
                <CardContent sx={{ p: 2, pb: "16px !important" }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                    <Checkbox 
                      size="small" 
                      checked={selectedIds.includes(cliente.id)}
                      onChange={() => handleSelectOne(cliente.id)}
                    />
                    <Box sx={{ flex: 1, ml: 0.5 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Typography variant="subtitle1" sx={{ fontWeight: 'bold', lineHeight: 1.2 }}>{cliente.nombre}</Typography>
                        {isLeadFrio(cliente.ultima_interaccion) && (
                          <Tooltip title="Lead Frío: Sin contacto hace +5 días">
                            <Box sx={{ width: 8, height: 8, bgcolor: 'error.main', borderRadius: '50%' }} />
                          </Tooltip>
                        )}
                      </Box>
                      {cliente.empresa && (
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.25 }}>
                          <FiBriefcase size={12} color={theme.palette.primary.main} />
                          <Typography variant="caption" sx={{ fontWeight: 600, color: 'primary.main' }}>
                            {cliente.empresa}
                          </Typography>
                        </Box>
                      )}
                      <Typography variant="body2" color="text.secondary">{cliente.email}</Typography>
                    </Box>
                    <Chip label={cliente.estado} color={getEstadoColor(cliente.estado)} size="small" />
                  </Box>
                  
                  {cliente.nicho && (
                    <Box sx={{ mb: 1, ml: 4.5 }}>
                      <Chip 
                        icon={<FiTarget size={12} />} 
                        label={cliente.nicho} 
                        size="small" 
                        variant="outlined"
                        sx={{ height: 20, fontSize: '0.7rem' }}
                      />
                    </Box>
                  )}

                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1, color: 'text.secondary' }}>
                    <FiPhone size={14} />
                    <Typography variant="body2">{cliente.telefono || 'Sin teléfono'}</Typography>
                  </Box>
                  
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2, color: 'text.secondary' }}>
                    <FiCalendar size={14} />
                    <Typography variant="body2" sx={{ fontSize: '0.8rem' }}>Interacción: {formatDate(cliente.ultima_interaccion)}</Typography>
                  </Box>

                  <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, borderTop: '1px solid #eee', pt: 1, flexWrap: 'wrap' }}>
                    <Tooltip title={cliente.favorito ? "Quitar de favoritos" : "Marcar como favorito"}><IconButton size="small" onClick={() => handleToggleFavorite(cliente)} sx={{ color: cliente.favorito ? '#ffb400' : '#ccc' }} aria-label="Favorito"><FiStar size={16} style={{ fill: cliente.favorito ? '#ffb400' : 'none' }} /></IconButton></Tooltip>
                    <Tooltip title="Ver detalles"><IconButton size="small" onClick={() => handleViewDetails(cliente)} sx={{ color: '#1976d2' }} aria-label={`Ver detalles de ${cliente.nombre}`}><FiEye size={16} /></IconButton></Tooltip>
                    <Tooltip title="Editar cliente"><IconButton size="small" onClick={() => handleEdit(cliente)} sx={{ color: '#ff9800' }} aria-label={`Editar a ${cliente.nombre}`}><FiEdit size={16} /></IconButton></Tooltip>
                    <Tooltip title="Generar documento"><IconButton size="small" onClick={() => verDocumentoCliente(cliente)} sx={{ color: documentoUrl ? '#1976d2' : '#9e9e9e' }} aria-label={`Ver documento ${cliente.nombre}`}><FiFileText size={16} /></IconButton></Tooltip>
                    <Tooltip title="Eliminar cliente"><IconButton size="small" onClick={() => handleDelete(cliente)} sx={{ color: '#f44336' }} aria-label={`Eliminar a ${cliente.nombre}`}><FiTrash2 size={16} /></IconButton></Tooltip>
                  </Box>
                </CardContent>
              </Card>
            ))}
          </Box>
          ) : (
            <CompactTable
              rows={paginatedClientes}
              getRowId={(c) => c.id}
              columns={[
                {
                  key: "select",
                  label: "",
                  width: 40,
                  align: "center",
                  render: (cliente) => (
                    <Checkbox
                      size="small"
                      checked={selectedIds.includes(cliente.id)}
                      onChange={() => handleSelectOne(cliente.id)}
                    />
                  ),
                },
                {
                  key: "nombre",
                  label: "Nombre",
                  render: (cliente) => (
                    <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                      {cliente.nombre}
                      {isLeadFrio(cliente.ultima_interaccion) && (
                        <Tooltip title="Lead Frío: Sin contacto hace +5 días">
                          <Box sx={{ width: 7, height: 7, bgcolor: "error.main", borderRadius: "50%" }} />
                        </Tooltip>
                      )}
                    </Box>
                  ),
                },
                {
                  key: "email",
                  label: "Email",
                  render: (cliente) => <>{cliente.email}</>,
                },
                {
                  key: "telefono",
                  label: "Teléfono",
                  render: (cliente) => <>{cliente.telefono || "—"}</>,
                },
                {
                  key: "estado",
                  label: "Estado",
                  align: "center",
                  render: (cliente) => (
                    <Chip label={cliente.estado} color={getEstadoColor(cliente.estado)} sx={{ height: 20, fontSize: "0.75rem" }} />
                  ),
                },
                {
                  key: "ultima_interaccion",
                  label: "Última Interacción",
                  render: (cliente) => (
                    <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                      <FiCalendar size={14} />
                      {formatDate(cliente.ultima_interaccion)}
                    </Box>
                  ),
                },
                {
                  key: "acciones",
                  label: "Acciones",
                  align: "right",
                  width: 220,
                  render: (cliente) => (
                    <Box sx={{ display: "flex", gap: 0.25, flexWrap: "wrap", justifyContent: "flex-end" }}>
                      <Tooltip title="Ver detalles"><IconButton size="small" onClick={() => handleViewDetails(cliente)} sx={{ color: '#1976d2' }} aria-label={`Ver detalles de ${cliente.nombre}`}><FiEye size={16} /></IconButton></Tooltip>
                      <Tooltip title={cliente.favorito ? "Quitar de favoritos" : "Marcar como favorito"}><IconButton size="small" onClick={() => handleToggleFavorite(cliente)} sx={{ color: cliente.favorito ? '#ffb400' : '#ccc' }} aria-label={`Favorito ${cliente.nombre}`}><FiStar size={16} style={{ fill: cliente.favorito ? '#ffb400' : 'none' }} /></IconButton></Tooltip>
                      <Tooltip title="Editar cliente"><IconButton size="small" onClick={() => handleEdit(cliente)} sx={{ color: '#ff9800' }} aria-label={`Editar a ${cliente.nombre}`}><FiEdit size={16} /></IconButton></Tooltip>
                      <Tooltip title="Llamar"><IconButton size="small" onClick={() => handleCall(cliente)} sx={{ color: BRAND.success }} aria-label={`Llamar a ${cliente.nombre}`}><FiPhone size={16} /></IconButton></Tooltip>
                      <Tooltip title="Enviar email"><IconButton size="small" onClick={() => handleEmail(cliente)} sx={{ color: '#9c27b0' }} aria-label={`Enviar email a ${cliente.nombre}`}><FiMail size={16} /></IconButton></Tooltip>
                      <Tooltip title="Enviar mensaje"><IconButton size="small" onClick={() => handleMessage(cliente)} sx={{ color: '#00bcd4' }} aria-label={`Enviar mensaje a ${cliente.nombre}`}><FiMessageSquare size={16} /></IconButton></Tooltip>
                      <Tooltip title="Enviar propuesta por WhatsApp"><IconButton size="small" disabled={propuestaBusy === cliente.id} onClick={() => handleEnviarPropuesta(cliente)} sx={{ color: BRAND.secondary }} aria-label={`Enviar propuesta a ${cliente.nombre}`}><FiSend size={16} /></IconButton></Tooltip>
                      <Tooltip title="Generar documento"><IconButton size="small" onClick={() => generarDocumentoCliente(cliente)} sx={{ color: documentoUrl ? '#1976d2' : '#9e9e9e' }} aria-label={`Generar documento ${cliente.nombre}`}><FiFileText size={16} /></IconButton></Tooltip>
                      <Tooltip title="Ver historial"><IconButton size="small" onClick={() => handleHistory(cliente)} sx={{ color: '#607d8b' }} aria-label={`Ver historial de ${cliente.nombre}`}><FiFileText size={16} /></IconButton></Tooltip>
                      <Tooltip title="Eliminar cliente"><IconButton size="small" onClick={() => handleDelete(cliente)} sx={{ color: '#f44336' }} aria-label={`Eliminar a ${cliente.nombre}`}><FiTrash2 size={16} /></IconButton></Tooltip>
                    </Box>
                  ),
                },
              ]}
              loading={loading}
              emptyText="Sin clientes"
            />
          )
        )}

        {!loading && !error && filteredClientes.length === 0 && (
          <Box sx={{ mt: 2 }}>
            <EmptyState
              title="No se encontraron clientes"
              description={searchTerm ? `No hay resultados para "${searchTerm}". Prueba con otros términos.` : "Tu base de datos de clientes está vacía. Comienza añadiendo tu primer cliente."}
              icon={<FiUsers size={40} />}
              actionLabel="Nuevo Cliente"
              onAction={handleOpenModal}
              color="#1976d2"
            />
          </Box>
        )}

        {/* Paginación */}
        {totalPages > 1 && (
          <Box sx={{ display: "flex", justifyContent: "center", mt: 3 }}>
            <Pagination
              count={totalPages}
              page={page}
              onChange={handlePageChange}
              color="primary"
              showFirstButton
              showLastButton
            />
          </Box>
        )}
      </Paper>
      
      {/* Modal para Crear/Editar Cliente */}
      <Dialog open={openModal} onClose={handleCloseModal} maxWidth="sm" fullWidth>
        <DialogTitle>
          <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            {editingClient ? "Editar Cliente" : "Nuevo Cliente"}
            <IconButton onClick={handleCloseModal} size="small">
              <FiX />
            </IconButton>
          </Box>
        </DialogTitle>
        <DialogContent>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1, mt: 1 }}>
            <TextField
              label="Nombre completo *"
              fullWidth
              value={formData.nombre}
              onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
              size="small"
              required
            />
            <TextField
              label="Email *"
              type="email"
              size="small"
              fullWidth
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              required
            />
              size="small"
            <TextField
              label="Teléfono"
              fullWidth
              value={formData.telefono}
              onChange={(e) => setFormData({ ...formData, telefono: e.target.value })}
              size="small"
            />
            <TextField
              label="Empresa"
              fullWidth
              value={formData.empresa}
              onChange={(e) => setFormData({ ...formData, empresa: e.target.value })}
              placeholder="Nombre de la empresa o marca"
              size="small"
            />
            <Typography variant="subtitle2" sx={{ mt: 1, fontSize: '0.78rem', fontWeight: 700, color: 'text.secondary' }}>Datos legales / Cámara de comercio</Typography>
            <Grid container spacing={1}>
              <Grid item xs={12} sm={6}>
                <TextField label="NIT" fullWidth size="small" value={formData.nit} onChange={(e) => setFormData({ ...formData, nit: e.target.value })} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField label="Razón social" fullWidth size="small" value={formData.razonSocial} onChange={(e) => setFormData({ ...formData, razonSocial: e.target.value })} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField label="Representante legal" fullWidth size="small" value={formData.representanteLegal} onChange={(e) => setFormData({ ...formData, representanteLegal: e.target.value })} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField label="Fecha constitución" type="date" fullWidth size="small" InputLabelProps={{ shrink: true }} value={formData.fechaConstitucion} onChange={(e) => setFormData({ ...formData, fechaConstitucion: e.target.value })} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField label="Cámara de comercio" fullWidth size="small" value={formData.camaraComercio} onChange={(e) => setFormData({ ...formData, camaraComercio: e.target.value })} placeholder="Ej: Cámara de Comercio de Villavicencio" />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField label="URL verificación" fullWidth size="small" value={formData.camaraComercioUrl} onChange={(e) => setFormData({ ...formData, camaraComercioUrl: e.target.value })} placeholder="https://..." />
              </Grid>
              <Grid item xs={12}>
                <TextField label="Notas legales" fullWidth size="small" multiline rows={2} value={formData.notasLegales} onChange={(e) => setFormData({ ...formData, notasLegales: e.target.value })} />
              </Grid>
            </Grid>
            <TextField
              label="¿Qué le duele al cliente? (Dolores)"
              fullWidth
              multiline
              rows={2}
              value={formData.dolores}
              size="small"
              onChange={(e) => setFormData({ ...formData, dolores: e.target.value })}
              placeholder="Ej: No vende por Instagram, su web es lenta..."
            />
            <TextField
              label="¿Qué necesita hoy? (Necesidad)"
              fullWidth
              value={formData.necesidades}
              onChange={(e) => setFormData({ ...formData, necesidades: e.target.value })}
            />
            <Grid container spacing={0.5}>
              <Grid item xs={12} md={4}>
                <FormControl fullWidth size="small">
                  <InputLabel shrink>Nicho / Industria</InputLabel>
                  <Select
                    value={formData.nicho}
                    label="Nicho / Industria"
                    onChange={(e) => setFormData({ ...formData, nicho: e.target.value })}
                    size="small"
                  >
                    <MenuItem value=""><em>Ninguno</em></MenuItem>
                    <MenuItem value="Tecnología">Tecnología</MenuItem>
                    <MenuItem value="Salud">Salud</MenuItem>
                    <MenuItem value="E-commerce">E-commerce</MenuItem>
                    <MenuItem value="Inmobiliaria">Inmobiliaria</MenuItem>
                    <MenuItem value="Educación">Educación</MenuItem>
                    <MenuItem value="Otro">Otro</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} md={4}>
                <FormControl fullWidth size="small">
                  <InputLabel shrink>Origen del Lead</InputLabel>
                  <Select
                    value={formData.origen}
                    label="Origen del Lead"
                    onChange={(e) => setFormData({ ...formData, origen: e.target.value })}
                    size="small"
                  >
                    <MenuItem value=""><em>No especificado</em></MenuItem>
                    <MenuItem value="n8n">n8n (Automatización)</MenuItem>
                    <MenuItem value="Instagram">Instagram</MenuItem>
                    <MenuItem value="Ads">Google/FB Ads</MenuItem>
                    <MenuItem value="Referido">Referido</MenuItem>
                    <MenuItem value="Directo">Directo / Web</MenuItem>
                    <MenuItem value="WhatsApp">WhatsApp</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} md={4}>
                <FormControl fullWidth size="small">
                  <InputLabel shrink>Estado</InputLabel>
                  <Select
                    value={formData.estado}
                    label="Estado"
                    onChange={(e) => setFormData({ ...formData, estado: e.target.value as "Activo" | "Inactivo" })}
                    size="small"
                  >
                    <MenuItem value="Activo">Activo</MenuItem>
                    <MenuItem value="Inactivo">Inactivo</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
            </Grid>
            <FormControl fullWidth>
              <InputLabel>Estado</InputLabel>
              <Select
                value={formData.estado}
                label="Estado"
                onChange={(e) => setFormData({ ...formData, estado: e.target.value as "Activo" | "Inactivo" })}
              >
                <MenuItem value="Activo">Activo</MenuItem>
                <MenuItem value="Inactivo">Inactivo</MenuItem>
              </Select>
            </FormControl>
            <TextField
              label="Última Interacción"
              type="date"
              fullWidth
              value={formData.ultimaInteraccion}
              onChange={(e) => setFormData({ ...formData, ultimaInteraccion: e.target.value })}
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseModal}>Cancelar</Button>
          <Button 
            onClick={handleSave} 
            variant="contained"
            disabled={saving}
            sx={{ backgroundColor: "#e91e63", '&:hover': { backgroundColor: "#c2185b" } }}
          >
            {saving ? "Guardando..." : "Guardar"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Snackbar para notificaciones */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={3000}
        onClose={handleCloseSnackbar}
      >
        <Alert 
          onClose={handleCloseSnackbar} 
          severity={snackbar.severity}
          sx={{ width: '100%' }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>

      {/* Drawer de Detalle del Cliente */}
      <Drawer
        anchor="right"
        open={!!selectedClient}
        onClose={() => setSelectedClient(null)}
        PaperProps={{ sx: { width: { xs: '100vw', sm: 420 } } }}
      >
        <Box sx={{ p: 2 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="h6">Detalle del cliente</Typography>
            <IconButton onClick={() => setSelectedClient(null)}><FiX /></IconButton>
          </Box>
          {selectedClient && (
            <Box sx={{ mt: 0.5 }}>
              <Tabs value={detailTab} onChange={(_, v) => setDetailTab(v)} variant="scrollable" scrollButtons="auto" sx={{ minHeight: 28, '& .MuiTab-root': { minHeight: 28, py: 0.25, fontSize: { xs: '0.65rem', sm: '0.7rem' }, minWidth: 0, px: 1 } }}>
                <Tab label="Datos" />
                <Tab label="Proyectos" />
                <Tab label="Oportunidades" />
                <Tab label="Tareas" />
              </Tabs>
              <Divider sx={{ mb: 1 }} />

              {/* Resumen 360 (siempre visible) */}
              <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', alignItems: 'center', mb: 1 }}>
                <Chip size="small" label={`Etapa: ${selectedClient.etapa || 'Nuevo'}`} sx={{ bgcolor: 'rgba(233,30,99,0.12)', color: '#e91e63', fontWeight: 700 }} />
                {selectedClient.motivo_perdida && (
                  <Chip size="small" label={`Motivo: ${selectedClient.motivo_perdida}`} sx={{ bgcolor: 'rgba(198,40,40,0.12)', color: '#c62828', fontWeight: 700 }} />
                )}
                {selectedClient.ultima_interaccion && (
                  <Typography variant="caption" color="text.secondary">
                    Últ. contacto: {new Date(selectedClient.ultima_interaccion).toLocaleDateString('es-CO')}
                  </Typography>
                )}
                <Button size="small" onClick={() => handleHistory(selectedClient)}>Ver historial</Button>
              </Box>

              {detailTab === 0 && (
                <Stack spacing={1}>
                  <Typography variant="subtitle2">Nombre</Typography>
                  <Typography variant="body2">{selectedClient.nombre}</Typography>
                  <Typography variant="subtitle2">Email</Typography>
                  <Typography variant="body2">{selectedClient.email}</Typography>
                  <Typography variant="subtitle2">Teléfono</Typography>
                  <Typography variant="body2">{selectedClient.telefono || '—'}</Typography>
                  <Typography variant="subtitle2">Empresa</Typography>
                  <Typography variant="body2">{selectedClient.empresa || '—'}</Typography>
                  <Typography variant="subtitle2">Nicho</Typography>
                  <Typography variant="body2">{selectedClient.nicho || '—'}</Typography>
                  <Typography variant="subtitle2">Estado</Typography>
                  <Chip size="small" label={selectedClient.estado} color={selectedClient.estado === 'Activo' ? 'success' : 'default'} />

                  <Box sx={{ mt: 1.5 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>Canal de envío</Typography>
                    <ToggleButtonGroup
                      size="small"
                      exclusive
                      value={canal}
                      onChange={(_, v) => v && setCanal(v)}
                    >
                      <ToggleButton value="whatsapp">WhatsApp</ToggleButton>
                      <ToggleButton value="email">Email</ToggleButton>
                      <ToggleButton value="ambos">Ambos</ToggleButton>
                    </ToggleButtonGroup>
                  </Box>

                  <Box sx={{ display: 'flex', gap: 1, mt: 1.5, flexWrap: 'wrap' }}>
                    <Button size="small" variant="contained" startIcon={<FiSend size={14} />} disabled={propuestaBusy === selectedClient.id} onClick={() => handleEnviarPropuesta(selectedClient)}>
                      Enviar propuesta
                    </Button>
                    <Button size="small" variant="outlined" startIcon={<FiFileText size={14} />} onClick={() => generarDocumentoCliente(selectedClient)}>
                      Generar PDF
                    </Button>
                  </Box>
                </Stack>
              )}

              {detailTab === 1 && (
                <Stack spacing={1}>
                  <Typography variant="subtitle2">Proyectos ({relatedProyectos.length})</Typography>
                  {relatedProyectos.length === 0 && <Typography variant="body2">Sin proyectos vinculados</Typography>}
                  {relatedProyectos.map((p: any) => (
                    <Paper key={p.id} sx={{ p: 1.2 }}>
                      <Typography variant="body2" sx={{ fontWeight: 'bold' }}>{p.nombre}</Typography>
                      <Typography variant="caption" color="text.secondary">{p.estado} • {new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(Number(p.presupuesto || 0))}</Typography>
                    </Paper>
                  ))}
                </Stack>
              )}

              {detailTab === 2 && (
                <Stack spacing={1}>
                  <Typography variant="subtitle2">Oportunidades ({relatedOportunidades.length})</Typography>
                  {relatedOportunidades.length === 0 && <Typography variant="body2">Sin oportunidades vinculadas</Typography>}
                  {relatedOportunidades.map((o: any) => (
                    <Paper key={o.id} sx={{ p: 1.2 }}>
                      <Typography variant="body2" sx={{ fontWeight: 'bold' }}>{o.nombre}</Typography>
                      <Typography variant="caption" color="text.secondary">Etapa: {o.etapa} • Valor: ${Number(o.valor || 0).toLocaleString('es-CO')}</Typography>
                    </Paper>
                  ))}
                </Stack>
              )}

              {detailTab === 3 && (
                <Stack spacing={1}>
                  <Typography variant="subtitle2">Tareas ({relatedTareas.length})</Typography>
                  {relatedTareas.length === 0 && <Typography variant="body2">Sin tareas vinculadas</Typography>}
                  {relatedTareas.map((t: any) => (
                    <Paper key={t.id} sx={{ p: 1.2 }}>
                      <Typography variant="body2" sx={{ fontWeight: 'bold' }}>{t.titulo}</Typography>
                      <Typography variant="caption" color="text.secondary">{t.estado} • Prioridad: {t.prioridad}</Typography>
                    </Paper>
                  ))}
                </Stack>
              )}
            </Box>
          )}
        </Box>
      </Drawer>

      {/* Drawer de Filtros Avanzados */}
      <Drawer
        anchor="right"
        open={isFilterDrawerOpen}
        onClose={() => setIsFilterDrawerOpen(false)}
        PaperProps={{ sx: { width: { xs: '100%', sm: 350 }, p: 3 } }}
      >
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
          <Typography variant="h6" sx={{ fontWeight: 'bold' }}>Filtros Avanzados</Typography>
          <IconButton onClick={() => setIsFilterDrawerOpen(false)}><FiX /></IconButton>
        </Box>
        <Divider sx={{ mb: 3 }} />

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {isMobile && (
            <TextField
              label="Buscar cliente"
              fullWidth
              placeholder="Nombre, email o teléfono..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              InputProps={{ startAdornment: <InputAdornment position="start"><FiSearch /></InputAdornment> }}
            />
          )}
          
          <FormControl fullWidth>
            <InputLabel>Estado del Cliente</InputLabel>
            <Select value={estadoFilter} label="Estado del Cliente" onChange={(e) => setEstadoFilter(e.target.value)}>
              <MenuItem value="all">Todos los estados</MenuItem>
              <MenuItem value="Activo">Activos</MenuItem>
              <MenuItem value="Inactivo">Inactivos</MenuItem>
            </Select>
          </FormControl>

          <FormControl fullWidth>
            <InputLabel>Nicho / Industria</InputLabel>
            <Select 
              value={industriaFilter} 
              label="Nicho / Industria" 
              onChange={(e) => setIndustriaFilter(e.target.value)}
            >
              <MenuItem value="all">Todas las industrias</MenuItem>
              <MenuItem value="Tecnología">Tecnología</MenuItem>
              <MenuItem value="Salud">Salud</MenuItem>
              <MenuItem value="E-commerce">E-commerce</MenuItem>
              <MenuItem value="Inmobiliaria">Inmobiliaria</MenuItem>
              <MenuItem value="Educación">Educación</MenuItem>
            </Select>
          </FormControl>

          <Box sx={{ mt: 'auto', pt: 3 }}>
            <Button fullWidth variant="contained" onClick={() => setIsFilterDrawerOpen(false)}>
              Aplicar Filtros ({filteredClientes.length})
            </Button>
            <Button fullWidth variant="text" onClick={() => { setSearchTerm(""); setEstadoFilter("all"); setIndustriaFilter("all"); }} sx={{ mt: 1 }}>
              Limpiar Filtros
            </Button>
          </Box>
        </Box>
      </Drawer>

      <HistorialCliente
        open={!!historialCliente}
        onClose={() => setHistorialCliente(null)}
        cliente={historialCliente}
      />

      <ScannerTarjetas
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onSave={loadClientes}
        onAction={handleScannerAction}
      />
      <ConfirmDialog
        open={!!deleteTarget}
        mensaje={`¿Eliminar a "${deleteTarget?.nombre || ''}"? Esta acción no se puede deshacer.`}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </Box>
  );
}