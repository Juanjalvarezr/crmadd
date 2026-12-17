import React from "react";
import { Drawer, List, ListItem, ListItemButton, ListItemIcon, ListItemText, Box, Divider, Badge, Tooltip, Chip, Typography, IconButton } from "@mui/material";
import { 
  FiBarChart, FiUsers, FiTrendingUp, FiCheckSquare, FiSettings, FiHome, 
  FiBell, FiActivity, FiPackage, FiDownload, FiUpload, FiCalendar, 
  FiFileText, FiDollarSign, FiTarget, FiChevronLeft, FiChevronRight, FiMessageSquare 
} from "react-icons/fi";
import { Link, useLocation } from "react-router";
import { BRAND } from "../theme";
import { useEffect, useState } from "react";
import { getCurrentRol, isSensitive, type Rol } from "../utils/rbac";

const DRAWER_WIDTH = 260;

type MenuItem = { label: string; icon: any; path: string; notifications: number; color: string };

const menuSections: { label: string; items: MenuItem[] }[] = [
  { label: "Principal", items: [
    { label: "Inicio", icon: FiHome, path: "/dashboard", notifications: 0, color: BRAND.primary },
    { label: "Inbox", icon: FiMessageSquare, path: "/inbox", notifications: 0, color: BRAND.info },
  ]},
  { label: "Clientes", items: [
    { label: "Clientes", icon: FiUsers, path: "/clientes", notifications: 0, color: BRAND.success },
    { label: "Prospectos", icon: FiUsers, path: "/prospectos", notifications: 0, color: BRAND.purple },
  ]},
  { label: "Comercial", items: [
    { label: "Servicios", icon: FiPackage, path: "/servicios", notifications: 0, color: BRAND.warning },
    { label: "Proyectos", icon: FiPackage, path: "/proyectos", notifications: 0, color: BRAND.blue },
    { label: "Oportunidades", icon: FiTrendingUp, path: "/ventas", notifications: 0, color: BRAND.purple },
    { label: "Cotizaciones", icon: FiFileText, path: "/cotizaciones", notifications: 0, color: "#009688" },
  ]},
  { label: "Operación", items: [
    { label: "Kanban", icon: FiTrendingUp, path: "/kanban", notifications: 0, color: "#607d8b" },
    { label: "Tareas", icon: FiCheckSquare, path: "/tareas", notifications: 0, color: BRAND.error },
    { label: "Facturación", icon: FiFileText, path: "/facturacion", notifications: 0, color: "#009688" },
    { label: "Contratos", icon: FiFileText, path: "/contratos", notifications: 0, color: "#795548" },
    { label: "Documentos", icon: FiFileText, path: "/documentos", notifications: 0, color: BRAND.warning },
    { label: "Calendario", icon: FiCalendar, path: "/calendario", notifications: 0, color: BRAND.warning },
  ]},
  { label: "Marketing", items: [
    { label: "Email Marketing", icon: FiActivity, path: "/email-marketing", notifications: 0, color: BRAND.secondary },
    { label: "Chatbot", icon: FiBell, path: "/chatbot", notifications: 0, color: "#00c853" },
  ]},
  { label: "Analítica", items: [
    { label: "Reportes", icon: FiBarChart, path: "/reportes", notifications: 0, color: "#607d8b" },
  ]},
  { label: "Administración", items: [
    { label: "Equipo", icon: FiUsers, path: "/equipo", notifications: 0, color: BRAND.blue },
    { label: "Configuración", icon: FiSettings, path: "/configuracion", notifications: 0, color: "#9e9e9e" },
  ]},
];

const menuItems = menuSections.flatMap((section) => section.items);

const quickActions = [
  { label: "Exportar Datos", icon: FiDownload, action: "export", color: BRAND.blue },
  { label: "Importar CSV", icon: FiUpload, action: "import", color: BRAND.success, disabled: true },
  { label: "Calendario", icon: FiCalendar, action: "calendar", color: BRAND.warning },
  { label: "Reportes", icon: FiFileText, action: "reports", color: BRAND.purple },
  { label: "Ventas", icon: FiDollarSign, action: "sales", color: BRAND.success },
  { label: "Metas", icon: FiTarget, action: "goals", color: BRAND.error },
];

interface SidebarProps {
  open?: boolean;
  onClose?: () => void;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ 
  open, 
  onClose, 
  isCollapsed = false, 
  onToggleCollapse 
}) => {
  const location = useLocation();
  const [rol, setRol] = useState<Rol>("admin");

  useEffect(() => {
    let mounted = true;
    getCurrentRol().then((r) => { if (mounted) setRol(r); }).catch(() => {});
    return () => { mounted = false; };
  }, []);

  const getNotificationCount = (path: string) => {
    const item = menuItems.find(item => item.path === path);
    return item?.notifications || 0;
  };

  const handleQuickAction = (action: string) => {
    switch (action) {
      case 'export':
        if (typeof window !== 'undefined') alert('Exportando datos a CSV...');
        break;
      case 'import':
        if (typeof window !== 'undefined') alert('Importando datos desde CSV...');
        break;
      case 'calendar':
        if (typeof window !== 'undefined') alert('Abriendo calendario...');
        break;
      case 'reports':
        if (typeof window !== 'undefined') alert('Generando reportes...');
        break;
      case 'sales':
        if (typeof window !== 'undefined') alert('Viendo panel de ventas...');
        break;
      case 'goals':
        if (typeof window !== 'undefined') alert('Configurando metas...');
        break;
      default:
            }
  };

  const drawerContent = (
    <Box sx={{ 
      height: '100%', 
      display: 'flex', 
      flexDirection: 'column',
      background: "linear-gradient(180deg, #0d0e15 0%, #12131a 100%)",
      color: "#e2e8f0",
      position: "relative"
    }}>
      {/* Botón de alternancia de colapsado (Escritorio) */}
      {onToggleCollapse && (
        <IconButton
          onClick={onToggleCollapse}
          sx={{
            position: "absolute",
            top: 24,
            right: isCollapsed ? 12 : 16,
            zIndex: 10,
            color: "rgba(255, 255, 255, 0.6)",
            backgroundColor: "rgba(255, 255, 255, 0.05)",
            border: "1px solid rgba(255, 255, 255, 0.1)",
            width: 28,
            height: 28,
            "&:hover": {
              color: BRAND.secondary,
              backgroundColor: "rgba(233, 30, 99, 0.15)",
              borderColor: "rgba(233, 30, 99, 0.3)",
              boxShadow: "0 0 12px rgba(233, 30, 99, 0.4)",
              transform: "scale(1.1)"
            },
            transition: "all 0.2s cubic-bezier(0.4, 0, 0.2, 1)",
            display: { xs: 'none', sm: 'flex' }
          }}
        >
          {isCollapsed ? <FiChevronRight size={16} /> : <FiChevronLeft size={16} />}
        </IconButton>
      )}

      {/* Header del Sidebar - Logo DESEO DIGITAL */}
      <Box sx={{ 
        p: isCollapsed ? "18px 6px" : 2, 
        textAlign: "center", 
        background: "linear-gradient(135deg, rgba(233, 30, 99, 0.08) 0%, rgba(156, 39, 176, 0.08) 100%)",
        borderBottom: "1px solid rgba(255, 255, 255, 0.05)",
        mb: 1.5,
        transition: "all 0.3s ease-in-out",
        display: "flex",
        flexDirection: "column",
        alignItems: "center"
      }}>
        {isCollapsed ? (
          <Tooltip title="Deseo Digital" placement="right">
            <Box sx={{ 
              width: 36, 
              height: 36, 
              borderRadius: "10px", 
              background: `linear-gradient(135deg, ${BRAND.secondary} 0%, ${BRAND.purple} 100%)`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: "0 4px 10px rgba(233, 30, 99, 0.25)",
              cursor: "pointer",
              "&:hover": {
                transform: "rotate(10deg) scale(1.05)",
                boxShadow: "0 4px 18px rgba(233, 30, 99, 0.5)"
              },
              transition: "all 0.3s ease-in-out"
            }}>
              <Typography sx={{ fontWeight: "bold", color: "white", fontSize: "1.1rem" }}>
                D
              </Typography>
            </Box>
          </Tooltip>
        ) : (
          <Box sx={{ width: "100%", pr: onToggleCollapse ? 2.5 : 0 }}>
            <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 0.5, mb: 0.25 }}>
              <Typography sx={{ fontWeight: 900, letterSpacing: 1.5, color: "#ffffff", fontSize: "1.05rem" }}>
                DESEO
              </Typography>
              <Typography sx={{ fontWeight: 900, letterSpacing: 1.5, color: BRAND.secondary, textShadow: "0 0 8px rgba(233, 30, 99, 0.25)", fontSize: "1.05rem" }}>
                ★
              </Typography>
            </Box>
            <Typography sx={{ fontWeight: "bold", letterSpacing: 3, color: BRAND.purple, fontSize: "0.95rem", mb: 0.5 }}>
              DIGITAL
            </Typography>
            <Chip 
              label="Agencia Inteligente" 
              size="small" 
              sx={{ 
                background: "rgba(0, 229, 255, 0.08)", 
                color: "#00e5ff", 
                border: "1px solid rgba(0, 229, 255, 0.2)", 
                fontSize: "0.65rem",
                fontWeight: "bold",
                height: 18
              }} 
            />
          </Box>
        )}
      </Box>
      
      {/* Indicador de Estado */}
      <Box sx={{ px: 1.5, mb: 1, transition: "all 0.3s ease-in-out" }}>
        {isCollapsed ? (
          <Tooltip title="Sistema Activo" placement="right">
            <Box sx={{ 
              display: "flex", 
              justifyContent: "center", 
              py: 0.75,
              position: "relative"
            }}>
              <Box sx={{ 
                width: 8, 
                height: 8, 
                borderRadius: "50%", 
                backgroundColor: "#4caf50",
                boxShadow: "0 0 0 0 rgba(76, 175, 80, 0.7)",
                animation: "pulse 1.8s infinite"
              }} />
            </Box>
          </Tooltip>
        ) : (
          <Box sx={{ 
            p: 1, 
            backgroundColor: "rgba(76, 175, 80, 0.04)", 
            borderRadius: 2,
            border: "1px solid rgba(76, 175, 80, 0.15)", 
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 1
          }}>
            <Box sx={{ 
              width: 7, 
              height: 7, 
              borderRadius: "50%", 
              backgroundColor: "#4caf50",
              boxShadow: "0 0 0 0 rgba(76, 175, 80, 0.7)",
              animation: "pulse 1.8s infinite"
            }} />
            <Typography sx={{ fontWeight: "bold", color: "#81c784", fontSize: "0.75rem", letterSpacing: 0.5 }}>
              SISTEMA ONLINE
            </Typography>
          </Box>
        )}
      </Box>
      
      <Divider sx={{ borderColor: "rgba(255, 255, 255, 0.05)", mb: 0.75 }} />
      
      {/* Menú Principal */}
      <List sx={{ px: 1, flexGrow: 1, overflowY: 'auto', py: 0.5 }}>
        {menuSections.map((section) => {
          const items = section.items.filter((item) => !(rol === "viewer" && isSensitive(item.path)));
          if (items.length === 0) return null;
          return (
            <Box key={section.label} sx={{ mb: 1 }}>
              {!isCollapsed && (
                <Typography variant="caption" sx={{ fontWeight: 800, color: "rgba(255,255,255,0.3)", textTransform: "uppercase", letterSpacing: 1.2, fontSize: "0.66rem", px: 2, py: 0.75, display: "block" }}>
                  {section.label}
                </Typography>
              )}
              {items.map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.path;
          const notificationCount = getNotificationCount(item.path);
          
          const itemButton = (
            <ListItemButton
              component={Link}
              to={item.path}
              onClick={onClose}
              sx={{
                backgroundColor: isActive ? "rgba(233, 30, 99, 0.12)" : "transparent",
                color: isActive ? "#ffffff" : "#a0aec0",
                "&:hover": { 
                  backgroundColor: isActive ? "rgba(233, 30, 99, 0.18)" : "rgba(255, 255, 255, 0.03)",
                  color: "#ffffff",
                  "& .MuiListItemIcon-root": { color: BRAND.secondary },
                  transform: isCollapsed ? "scale(1.05)" : "translateX(6px)"
                },
                borderRadius: "12px",
                transition: "all 0.25s cubic-bezier(0.4, 0, 0.2, 1)",
                py: 1,
                px: isCollapsed ? 1.5 : 2,
                display: "flex",
                justifyContent: isCollapsed ? "center" : "flex-start",
                position: "relative",
                mb: 0.5
              }}
            >
              {/* Indicador izquierdo brillante para item activo */}
              {isActive && (
                <Box sx={{
                  position: "absolute",
                  left: 0,
                  top: "20%",
                  height: "60%",
                  width: 4,
                  backgroundColor: "#e91e63",
                  borderRadius: "0 4px 4px 0",
                  boxShadow: "0 0 8px #e91e63"
                }} />
              )}

              <ListItemIcon sx={{ 
                minWidth: isCollapsed ? "auto" : 36,
                color: isActive ? "#e91e63" : "rgba(255, 255, 255, 0.5)",
                transition: "color 0.2s ease",
                justifyContent: "center"
              }}>
                <Box sx={{ position: "relative", display: "flex", alignItems: "center" }}>
                  <Icon size={20} />
                  {notificationCount > 0 && (
                    <Badge 
                      badgeContent={notificationCount > 99 ? "99+" : notificationCount} 
                      color="error"
                      sx={{
                        position: "absolute",
                        top: -8,
                        right: -8,
                        "& .MuiBadge-badge": {
                          fontSize: "0.58rem",
                          height: 14,
                          minWidth: 14,
                          backgroundColor: "#f44336",
                          border: "2px solid #0d0e15"
                        }
                      }}
                    />
                  )}
                </Box>
              </ListItemIcon>
              
              {!isCollapsed && (
                <ListItemText 
                  primary={item.label} 
                  sx={{ 
                    m: 0,
                    pl: 1,
                    "& .MuiListItemText-primary": {
                      fontWeight: isActive ? 700 : 500,
                      fontSize: "0.85rem",
                      letterSpacing: 0.3
                    }
                  }}
                />
              )}
            </ListItemButton>
          );

          return (
            <ListItem disablePadding key={item.path} sx={{ display: "block" }}>
              {isCollapsed ? (
                <Tooltip title={item.label} placement="right" arrow>
                  {itemButton}
                </Tooltip>
              ) : (
                itemButton
              )}
            </ListItem>
          );
      })}
    </Box>
  );
})}

        <Divider sx={{ my: 2, borderColor: "rgba(255, 255, 255, 0.05)" }} />
        
        {/* Acciones Rápidas */}
        {!isCollapsed && (
          <Box sx={{ px: 2, mb: 1.5 }}>
            <Typography variant="caption" sx={{ fontWeight: 800, color: "rgba(255, 255, 255, 0.3)", textTransform: "uppercase", letterSpacing: 1.5, fontSize: "0.68rem" }}>
              Herramientas
            </Typography>
          </Box>
        )}

        <Box sx={{ 
          px: isCollapsed ? 1 : 2, 
          display: "flex", 
          flexDirection: isCollapsed ? "column" : "row", 
          alignItems: "center",
          justifyContent: isCollapsed ? "center" : "flex-start",
          flexWrap: "wrap",
          gap: 1.2, 
          mb: 2 
        }}>
          {quickActions.map((action) => {
            const Icon = action.icon;
            const isDisabled = (action as any).disabled;
            const actionBtn = (
              <IconButton
                size="small"
                disabled={isDisabled}
                onClick={() => !isDisabled && handleQuickAction(action.action)}
                sx={{
                  backgroundColor: isDisabled ? "rgba(255, 255, 255, 0.02)" : "rgba(255, 255, 255, 0.04)",
                  border: "1px solid rgba(255, 255, 255, 0.06)",
                  color: isDisabled ? "rgba(255, 255, 255, 0.2)" : "rgba(255, 255, 255, 0.6)",
                  width: 38,
                  height: 38,
                  borderRadius: "10px",
                  "&:hover": {
                    backgroundColor: isDisabled ? "rgba(255, 255, 255, 0.02)" : action.color,
                    color: isDisabled ? "rgba(255, 255, 255, 0.2)" : "#ffffff",
                    borderColor: isDisabled ? "rgba(255, 255, 255, 0.06)" : action.color,
                    transform: isDisabled ? "none" : "scale(1.1) translateY(-2px)",
                    boxShadow: isDisabled ? "none" : `0 4px 12px ${action.color}40`
                  },
                  transition: "all 0.25s cubic-bezier(0.4, 0, 0.2, 1)",
                }}
              >
                <Icon size={16} />
              </IconButton>
            );

            return (
              <Tooltip 
                title={isDisabled ? `${action.label} (Temporalmente deshabilitado por mantenimiento)` : action.label} 
                key={action.action} 
                placement="right" 
                arrow
              >
                <span style={{ display: "inline-flex" }}>{actionBtn}</span>
              </Tooltip>
            );
          })}
        </Box>
      </List>
      
      <Divider sx={{ borderColor: "rgba(255, 255, 255, 0.05)" }} />
      
      {/* Footer del Sidebar */}
      <Box sx={{ 
        p: 2,
        backgroundColor: "rgba(0, 0, 0, 0.15)",
        textAlign: "center"
      }}>
        {isCollapsed ? (
          <Tooltip title="Versión 2.0.1 - © 2026 CRM Agencia" placement="right">
            <Typography variant="caption" sx={{ fontWeight: "bold", color: "rgba(255,255,255,0.2)", cursor: "pointer" }}>
              v2.0.2
            </Typography>
          </Tooltip>
        ) : (
          <Box>
            <Chip 
              label="v2.0.2" 
              size="small" 
              variant="outlined"
              sx={{ 
                fontSize: "0.6rem",
                height: 18,
                borderColor: "rgba(255, 255, 255, 0.15)",
                color: "rgba(255, 255, 255, 0.4)",
                fontWeight: "bold",
                mb: 1
              }} 
            />
            <Typography variant="caption" sx={{ display: "block", color: "rgba(255,255,255,0.35)", fontSize: "0.68rem" }}>
              © 2026 DESEO DIGITAL CRM
            </Typography>
          </Box>
        )}
      </Box>

      {/* Estilos globales inyectados para micro-animaciones */}
      <style>{`
        @keyframes pulse {
          0% {
            box-shadow: 0 0 0 0 rgba(76, 175, 80, 0.7);
          }
          70% {
            box-shadow: 0 0 0 6px rgba(76, 175, 80, 0);
          }
          100% {
            box-shadow: 0 0 0 0 rgba(76, 175, 80, 0);
          }
        }
      `}</style>
    </Box>
  );

  return (
    <Box
      component="nav"
      sx={{ 
        width: { sm: isCollapsed ? 70 : 200, md: isCollapsed ? 70 : DRAWER_WIDTH }, 
        flexShrink: { sm: 0 },
        transition: "width 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
      }}
    >
      {/* Drawer Móvil */}
      <Drawer
        variant="temporary"
        open={open}
        onClose={onClose}
        ModalProps={{
          keepMounted: true,
        }}
        sx={{
          display: { xs: 'block', sm: 'none' },
          zIndex: 1500,
          '& .MuiDrawer-paper': {
            boxSizing: 'border-box',
            width: '85vw',
            maxWidth: DRAWER_WIDTH,
            border: "none"
          },
        }}
      >
        {drawerContent}
      </Drawer>
      
      {/* Drawer Escritorio */}
      <Drawer
        variant="permanent"
        sx={{
          display: { xs: 'none', sm: 'block' },
          '& .MuiDrawer-paper': { 
            boxSizing: 'border-box', 
            width: isCollapsed ? 70 : { sm: 200, md: DRAWER_WIDTH },
            backgroundColor: "#0d0e15",
            borderRight: "1px solid rgba(255, 255, 255, 0.05)",
            transition: "width 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
            overflowX: "hidden"
          },
        }}
        open
      >
        {drawerContent}
      </Drawer>
    </Box>
  );
};

export const DRAWER_WIDTH_CONST = DRAWER_WIDTH;
