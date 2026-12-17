import ConfirmDialog from '../components/ConfirmDialog';
import { useState, useEffect } from "react";
import { 
  Box, Typography, Paper, Grid, Button, Card, CardContent, CardActions,
  Chip, Dialog, DialogTitle, DialogContent, DialogActions, TextField,
  FormControl, InputLabel, Select, MenuItem, IconButton, Snackbar, Alert,
  CircularProgress, Divider, List, ListItem, ListItemText, ListItemSecondaryAction
} from "@mui/material";
import { 
  FiEdit, FiTrash2, FiStar, FiClock, FiX, FiPlusCircle 
} from "react-icons/fi";
import { serviciosService } from "../services/supabase";
import { EmptyState } from "../components/EmptyState";
import { ListToolbar } from "../components/ListToolbar";
import { globalSnack } from "../components/GlobalSnackbar";
import { ErrorState } from "../components/ui";

export function meta() {
  return [
    { title: "Servicios | CRM DESEO DIGITAL" },
    { name: "description", content: "Gestión de paquetes y servicios de la agencia" },
  ];
}

export default function Servicios() {
  const [servicios, setServicios] = useState<any[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterEstado, setFilterEstado] = useState<string>("");
  const [filterCategoria, setFilterCategoria] = useState<string>("");
  const [openModal, setOpenModal] = useState(false);
  const [editingServicio, setEditingServicio] = useState<any | null>(null);
  const [saving, setSaving] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, message: "", severity: "success" as "success" | "error" });

  const [formData, setFormData] = useState({
    nombre: "",
    categoria: "SEO",
    descripcion: "",
    precio_base: 0,
    duracion: "",
    incluye: [] as string[],
    estado: "Activo" as "Activo" | "Inactivo",
    popularidad: 3
  });

  const [nuevoItemIncluye, setNuevoItemIncluye] = useState("");
  
  const loadServicios = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await serviciosService.getAll();
      const unique = (Array.isArray(data) ? data : []).filter((x: any, idx: number, arr: any[]) => arr.findIndex((y: any) => y.nombre === x.nombre) === idx);
      const term = searchTerm.toLowerCase();
      const filtered = unique.filter((s: any) => {
        const matchS = s.nombre.toLowerCase().includes(term) || (s.descripcion || "").toLowerCase().includes(term);
        const matchE = !filterEstado || s.estado === filterEstado;
        const matchC = !filterCategoria || s.categoria === filterCategoria;
        return matchS && matchE && matchC;
      });
      setServicios(filtered);
    } catch (err: any) {
      setError(err?.message || "Error al cargar servicios");
      setServicios([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadServicios();
  }, []);

  const handleOpenModal = (servicio?: any) => {
    if (servicio) {
      setEditingServicio(servicio);
      setFormData({
        nombre: servicio.nombre,
        categoria: servicio.categoria,
        descripcion: servicio.descripcion || "",
        precio_base: servicio.precio_base,
        duracion: servicio.duracion || "",
        incluye: servicio.incluye || [],
        estado: servicio.estado,
        popularidad: servicio.popularidad
      });
    } else {
      setEditingServicio(null);
      setFormData({
        nombre: "",
        categoria: "SEO",
        descripcion: "",
        precio_base: 0,
        duracion: "",
        incluye: [],
        estado: "Activo",
        popularidad: 3
      });
    }
    setOpenModal(true);
  };

  const handleCloseModal = () => {
    setOpenModal(false);
    setEditingServicio(null);
    setNuevoItemIncluye("");
  };

  const handleAddItemIncluye = () => {
    if (nuevoItemIncluye.trim()) {
      setFormData(prev => ({
        ...prev,
        incluye: [...prev.incluye, nuevoItemIncluye.trim()]
      }));
      setNuevoItemIncluye("");
    }
  };

  const handleRemoveItemIncluye = (index: number) => {
    setFormData(prev => ({
      ...prev,
      incluye: prev.incluye.filter((_, i) => i !== index)
    }));
  };

  const handleSave = async () => {
    if (!formData.nombre || formData.precio_base <= 0) {
      setSnackbar({ open: true, message: "Nombre y precio base son obligatorios", severity: "error" });
      return;
    }

    setSaving(true);
    try {
      if (editingServicio) {
        await serviciosService.update(editingServicio.id, formData);
        setSnackbar({ open: true, message: "Servicio actualizado correctamente", severity: "success" });
      } else {
        await serviciosService.create(formData as any);
        setSnackbar({ open: true, message: "Servicio creado correctamente", severity: "success" });
      }
      loadServicios();
      handleCloseModal();
    } catch (err: any) {
      setSnackbar({ open: true, message: "Error al guardar: " + err.message, severity: "error" });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (item: any) => setDeleteTarget(item);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await serviciosService.delete(Number(deleteTarget.id));
      globalSnack.show("Servicio eliminado", "success");
    } catch (err: any) {
      globalSnack.show(err.message || "Error al eliminar", "error");
    } finally {
      setDeleteTarget(null);
    }
  };

  const formatCurrency = (val: number) => 
    new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(val);

  return (
    <Box sx={{ p: { xs: 1, sm: 1.5, md: 2 } }}>
      <Box sx={{ mb: { xs: 2.5, sm: 3 } }}>
        <ListToolbar
          title="Servicios"
          onCreate={() => handleOpenModal()}
          onRefresh={loadServicios}
          searchPlaceholder="Buscar servicio..."
        />
      </Box>

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', p: 3 }}><CircularProgress /></Box>
      ) : error ? (
        <ErrorState title="No se pudieron cargar los servicios" message={error} />
      ) : (
        <Grid container spacing={{ xs: 1, sm: 1.5 }}>
          {servicios.map((servicio) => (
            <Grid item xs={6} sm={6} md={4} key={servicio.id}>
              <Card sx={{ 
                height: '100%', 
                display: 'flex', 
                flexDirection: 'column',
                borderRadius: 2
              }}>
                <CardContent sx={{ flexGrow: 1, p: { xs: 1.5, sm: 2 } }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                    <Chip label={servicio.categoria} size="small" color="primary" variant="outlined" sx={{ height: 24, fontSize: '0.7rem' }} />
                    <Box sx={{ display: 'flex', alignItems: 'center', color: '#daa520' }}>
                      {[...Array(5)].map((_, i) => (
                        <FiStar key={i} size={12} fill={i < servicio.popularidad ? "#daa520" : "none"} />
                      ))}
                    </Box>
                  </Box>
                  <Typography variant="subtitle2" sx={{ fontWeight: 'bold', mb: 1 }}>{servicio.nombre}</Typography>
                  <Typography variant="h6" sx={{ color: '#e91e63', fontWeight: 'bold', mb: 1, fontSize: { xs: '1rem', sm: '1.25rem' } }}>
                    {formatCurrency(servicio.precio_base)}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ mb: 1, display: 'block' }}>
                    {servicio.descripcion}
                  </Typography>
                  
                  {servicio.duracion && (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 1, color: 'text.secondary' }}>
                      <FiClock size={14} />
                      <Typography variant="caption">Duración: {servicio.duracion}</Typography>
                    </Box>
                  )}

                  <Divider sx={{ my: 1 }} />
                  <Typography variant="caption" sx={{ fontWeight: 'bold', display: 'block', mb: 0.5 }}>Incluye:</Typography>
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                    {servicio.incluye?.map((item: string, i: number) => (
                      <Chip key={i} label={item} size="small" variant="outlined" sx={{ fontSize: '0.7rem', height: 22 }} />
                    ))}
                  </Box>
                </CardContent>
                <CardActions sx={{ justifyContent: 'flex-end', p: { xs: 1, sm: 1.5 }, pt: 0 }}>
                  <IconButton size="small" aria-label="Acción" onClick={() => handleOpenModal(servicio)} color="primary">
                    <FiEdit size={16} />
                  </IconButton>
                  <IconButton size="small" aria-label="Acción" onClick={() => handleDelete(servicio.id)} color="error">
                    <FiTrash2 size={16} />
                  </IconButton>
                </CardActions>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}

      {/* Modal Crear/Editar */}
      <Dialog open={openModal} onClose={handleCloseModal} maxWidth="sm" fullWidth>
        <DialogTitle>{editingServicio ? "Editar Servicio" : "Nuevo Servicio"}</DialogTitle>
        <DialogContent dividers>
          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            <Grid item xs={12}>
              <TextField
                label="Nombre del Servicio"
                fullWidth
                value={formData.nombre}
                onChange={e => setFormData({ ...formData, nombre: e.target.value })}
              />
            </Grid>
            <Grid item xs={6} sm={6}>
              <FormControl fullWidth>
                <InputLabel>Categoría</InputLabel>
                <Select
                  value={formData.categoria}
                  label="Categoría"
                  onChange={e => setFormData({ ...formData, categoria: e.target.value })}
                >
                  <MenuItem value="SEO">SEO</MenuItem>
                  <MenuItem value="SEM">SEM</MenuItem>
                  <MenuItem value="Social Media">Social Media</MenuItem>
                  <MenuItem value="Diseño Web">Diseño Web</MenuItem>
                  <MenuItem value="Contenido">Contenido</MenuItem>
                  <MenuItem value="Analytics">Analytics</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={6} sm={6}>
              <TextField
                label="Precio Base (COP)"
                type="number"
                fullWidth
                value={formData.precio_base}
                onChange={e => setFormData({ ...formData, precio_base: Number(e.target.value) })}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                label="Descripción"
                multiline
                rows={3}
                fullWidth
                value={formData.descripcion}
                onChange={e => setFormData({ ...formData, descripcion: e.target.value })}
              />
            </Grid>
            <Grid item xs={6} sm={6}>
              <TextField
                label="Duración"
                fullWidth
                placeholder="Ej: Mensual, 15 días"
                value={formData.duracion}
                onChange={e => setFormData({ ...formData, duracion: e.target.value })}
              />
            </Grid>
            <Grid item xs={6} sm={6}>
              <FormControl fullWidth>
                <InputLabel>Popularidad (1-5)</InputLabel>
                <Select
                  value={formData.popularidad}
                  label="Popularidad (1-5)"
                  onChange={e => setFormData({ ...formData, popularidad: Number(e.target.value) })}
                >
                  {[1, 2, 3, 4, 5].map(v => <MenuItem key={v} value={v}>{v} Estrellas</MenuItem>)}
                </Select>
              </FormControl>
            </Grid>
            
            <Grid item xs={12}>
              <Typography variant="subtitle2" sx={{ mb: 1 }}>Items Incluidos</Typography>
              <Box sx={{ display: 'flex', gap: 1, mb: 1 }}>
                <TextField 
                  size="small" 
                  fullWidth 
                  placeholder="Añadir item..." 
                  value={nuevoItemIncluye}
                  onChange={e => setNuevoItemIncluye(e.target.value)}
                  onKeyPress={e => e.key === 'Enter' && handleAddItemIncluye()}
                />
                <Button variant="outlined" onClick={handleAddItemIncluye}><FiPlusCircle /></Button>
              </Box>
              <Paper variant="outlined" sx={{ p: 1, maxHeight: 150, overflow: 'auto' }}>
                <List dense>
                  {formData.incluye.map((item, index) => (
                    <ListItem key={index}>
                      <ListItemText primary={item} />
                      <ListItemSecondaryAction>
                        <IconButton size="small" aria-label="Acción" edge="end" onClick={() => handleRemoveItemIncluye(index)}>
                          <FiX />
                        </IconButton>
                      </ListItemSecondaryAction>
                    </ListItem>
                  ))}
                  {formData.incluye.length === 0 && (
                    <EmptyState title="Sin items" description="Agregá el primer item al servicio." actionLabel="Nuevo item" />
                  )}
                </List>
              </Paper>
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseModal}>Cancelar</Button>
          <Button 
            variant="contained" 
            onClick={handleSave} 
            disabled={saving}
            sx={{ backgroundColor: "#e91e63", '&:hover': { backgroundColor: "#c2185b" } }}
          >
            {saving ? "Guardando..." : "Guardar"}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
      >
        <Alert severity={snackbar.severity} variant="filled">{snackbar.message}</Alert>
      </Snackbar>
    <ConfirmDialog
      open={!!deleteTarget}
      mensaje={`¿Eliminar el servicio "${deleteTarget?.nombre || ''}"? Esta acción no se puede deshacer.`}
      onConfirm={confirmDelete}
      onCancel={() => setDeleteTarget(null)}
    />

    </Box>
  );
}