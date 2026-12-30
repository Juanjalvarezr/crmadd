import { useState, useEffect, useCallback, lazy, Suspense } from "react";
import { useCRMStore } from "../store/useCRMStore";
import { globalSnack } from "../components/GlobalSnackbar";
import { downloadCsv } from "../utils/exportCsv";
import {
  Box, Typography, Paper, Button, CircularProgress, ToggleButtonGroup, ToggleButton, Tooltip
} from "@mui/material";
import { FiDownload, FiInfo } from "react-icons/fi";
import PanelHoy from "../components/PanelHoy";
import IntroBloques from "../components/IntroBloques";
import { prospectingService } from "../services/prospectingService";

const FacturacionChart = lazy(() =>
  import("../components/DashboardCharts").then((m) => ({ default: m.FacturacionChart }))
);
const PipelineChart = lazy(() =>
  import("../components/DashboardCharts").then((m) => ({ default: m.PipelineChart }))
);
const ProyectosPie = lazy(() =>
  import("../components/DashboardCharts").then((m) => ({ default: m.ProyectosPie }))
);

const chartFallback = (h: number) => (
  <Box sx={{ height: h, display: "flex", alignItems: "center", justifyContent: "center" }}>
    <CircularProgress size={28} />
  </Box>
);

type Tab = "resumen" | "ventas" | "proyectos" | "clientes" | "facturacion" | "prospectos";
type Range = "7d" | "30d" | "90d" | "all";

export function meta() {
  return [{ title: "Inicio | CRM DESEO DIGITAL" }];
}

function filterByDate(items: any[], dateField = "created_at", range: Range) {
  if (range === "all") return items;
  const now = new Date();
  const days = range === "7d" ? 7 : range === "30d" ? 30 : 90;
  const from = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
  return items.filter((it: any) => {
    const d = new Date(it[dateField] || it.created_at || now);
    return d >= from;
  });
}

export default function Dashboard() {
  const { proyectos, clientes, facturas, tareas, oportunidades, fetchDashboardData } = useCRMStore();
  const [tab, setTab] = useState<Tab>("resumen");
  const [intro, setIntro] = useState(true);
  const closeIntro = useCallback(() => setIntro(false), []);
  const [range, setRange] = useState<Range>("30d");
  const [ready, setReady] = useState(false);

    useEffect(() => {
      let cancelled = false;
    (async () => {
      await fetchDashboardData();
      if (!cancelled) setReady(true);
    })();
    return () => { cancelled = true; };
      }, [fetchDashboardData]);

      const [prospectos, setProspectos] = useState<any[]>([]);
      const [fuenteFiltro, setFuenteFiltro] = useState<"todo" | "manual" | "csv">("todo");

      useEffect(() => {
        let cancelled = false;
        (async () => {
          try {
            const data = await prospectingService.getAll();
            if (!cancelled) setProspectos(data || []);
          } catch {
            if (!cancelled) setProspectos([]);
          }
        })();
        return () => { cancelled = true; };
      }, []);

      if (!ready) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", alignItems: "center", height: "100vh" }}>
        <CircularProgress size={50} sx={{ color: "#e91e63" }} />
      </Box>
    );
  }

  const proyectosF = filterByDate(proyectos, "created_at", range);
  const clientesF = filterByDate(clientes, "created_at", range);
  const facturasF = filterByDate(facturas, "created_at", range);
  const tareasF = filterByDate(tareas, "created_at", range);
  const cotizacionesF = filterByDate(oportunidades || [], "created_at", range);

  const totalProyectos = proyectosF.length;
  const proyectosActivos = proyectosF.filter((p: any) => p.estado === "en_progreso" || p.estado === "planificacion").length;
  const totalClientes = clientesF.length;
  const clientesActivos = clientesF.filter((c: any) => c.estado === "Activo").length;
  const totalFacturas = facturasF.length;
  const facturasPagadas = facturasF.filter((f: any) => f.estado === "pagada").length;
  const facturasVencidas = facturasF.filter((f: any) => f.estado === "vencida").length;
  const valorFacturado = facturasF.reduce((acc: number, f: any) => acc + Number((f as any).total || (f as any).monto || 0), 0);
  const valorPipeline = cotizacionesF.reduce((acc: number, c: any) => acc + Number(c.total || 0), 0);
  const cotizacionesPendientes = cotizacionesF.filter((c: any) => c.estado === "pendiente" || c.estado === "enviada").length;
  const tareasPendientes = tareasF.filter((t: any) => t.estado !== "Completada").length;

  const facturacionMensual = facturasF.reduce((acc: any[], f: any) => {
    const d = new Date(f.created_at || f.fecha_emision || Date.now());
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const row = acc.find((r) => r.mes === key);
    const monto = Number((f as any).total || (f as any).monto || 0);
    if (row) row.monto += monto; else acc.push({ mes: key, monto });
    return acc;
  }, []).sort((a, b) => a.mes.localeCompare(b.mes));

  const pipelinePorEtapa = (cotizacionesF || []).reduce((acc: any[], c: any) => {
    const etapa = c.etapa || c.estado || "Sin etapa";
    const row = acc.find((r) => r.etapa === etapa);
    if (row) row.valor += Number(c.total || 0); else acc.push({ etapa, valor: Number(c.total || 0) });
    return acc;
  }, []);

  const distribucionProyectos = [
    { name: "Activos", value: proyectosF.filter((p: any) => p.estado === "en_progreso" || p.estado === "planificacion").length },
    { name: "Cerrados", value: proyectosF.filter((p: any) => p.estado === "cerrado" || p.estado === "finalizado").length },
    { name: "Otros", value: Math.max(0, proyectosF.length - proyectosF.filter((p: any) => ["en_progreso", "planificacion", "cerrado", "finalizado"].includes(p.estado)).length) },
  ].filter((x) => x.value > 0);

  const kpiCard = (title: string, value: string | number, sub: string, color: string) => (
    <Tooltip title={sub} arrow>
      <Paper sx={{ p: { xs: 1, sm: 1.5 }, borderRadius: 1.5, border: "1px solid", borderColor: "divider", flex: "1 1 160px", cursor: "pointer", transition: "transform .1s", "&:hover": { transform: "translateY(-1px)" }, display: "flex", flexDirection: "column", gap: 0.25 }}>
        <Typography variant="caption" sx={{ color: "text.secondary", textTransform: "uppercase", letterSpacing: "0.05em", fontSize: "0.65rem", lineHeight: 1.2 }}>{title}</Typography>
        <Typography sx={{ fontWeight: 800, color, fontSize: { xs: "1.1rem", sm: "1.35rem" }, lineHeight: 1.2 }}>{value}</Typography>
        <Typography variant="caption" sx={{ color: "text.secondary", fontSize: "0.65rem", lineHeight: 1.2 }}>{sub}</Typography>
      </Paper>
    </Tooltip>
  );

  const handleExport = (filename: string, headers: string[], rows: any[]) => {
    try {
      downloadCsv(filename, headers, rows);
      globalSnack.show("CSV exportado", "success");
    } catch (e: any) {
      globalSnack.show(e.message || "Error exportando CSV", "error");
    }
  };

  if (intro) {
      return <IntroBloques onDone={closeIntro} />;
    }

  const ranges: { key: Range; label: string }[] = [
    { key: "7d", label: "7 días" },
    { key: "30d", label: "30 días" },
    { key: "90d", label: "90 días" },
    { key: "all", label: "Todo" },
  ];

  return (
    <Box sx={{ minHeight: "100vh", p: { xs: 2, sm: 3 } }}>
      <Box sx={{ maxWidth: 1280, mx: "auto" }}>
        <Box sx={{ mb: 2, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 1.5 }}>
          <Box>
            <Typography variant="h4" sx={{ fontWeight: 800 }}>Panel de Inicio</Typography>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>Métricas y datos del CRM</Typography>
          </Box>
          <Box sx={{ display: "flex", gap: 1, alignItems: "center", flexWrap: "wrap" }}>
            <ToggleButtonGroup size="small" exclusive value={range} onChange={(_, next) => next && setRange(next)}>
              {ranges.map((r) => (<ToggleButton key={r.key} value={r.key}>{r.label}</ToggleButton>))}
            </ToggleButtonGroup>
            <ToggleButtonGroup size="small" exclusive value={tab} onChange={(_, next) => next && setTab(next)}>
              {(["resumen", "ventas", "proyectos", "clientes", "facturacion", "prospectos"] as Tab[]).map((t) => (<ToggleButton key={t} value={t}>{t[0].toUpperCase() + t.slice(1)}</ToggleButton>))}
            </ToggleButtonGroup>
          </Box>
        </Box>

        {tab === "resumen" && (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <PanelHoy tareas={tareas} facturas={facturas} />
            <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap" }}>
              {kpiCard("Proyectos", totalProyectos, `${proyectosActivos} activos`, "#E91E63")}
              {kpiCard("Clientes", totalClientes, `${clientesActivos} activos`, "#2196F3")}
              {kpiCard("Facturación", totalFacturas, `${facturasPagadas} pagadas`, "#4CAF50")}
              {kpiCard("Pipeline", `$${Number(valorPipeline).toLocaleString("es-CO")}`, `${cotizacionesPendientes} pendientes`, "#9C27B0")}
              {kpiCard("Facturado", `$${Number(valorFacturado).toLocaleString("es-CO")}`, "Facturas emitidas", "#009688")}
              {kpiCard("Tareas", tareasF.length, `${tareasPendientes} pendientes`, "#FF9800")}
            </Box>
            <Paper sx={{ p: 2, borderRadius: 2 }}>
              <Typography variant="subtitle2" sx={{ mb: 1 }}>Facturación mensual</Typography>
              <Suspense fallback={chartFallback(260)}>
                <FacturacionChart data={facturacionMensual} height={260} />
              </Suspense>
            </Paper>
            <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap" }}>
              <Paper sx={{ p: 2, borderRadius: 2, flex: "1 1 300px" }}>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>Pipeline por etapa</Typography>
                <Suspense fallback={chartFallback(220)}>
                  <PipelineChart data={pipelinePorEtapa} height={220} />
                </Suspense>
              </Paper>
              <Paper sx={{ p: 2, borderRadius: 2, flex: "1 1 240px" }}>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>Proyectos</Typography>
                <Suspense fallback={chartFallback(220)}>
                  <ProyectosPie data={distribucionProyectos} height={220} />
                </Suspense>
              </Paper>
            </Box>
            <Box>
              <Button variant="outlined" startIcon={<FiDownload size={16} />} onClick={() => handleExport("dashboard_resumen.csv", ["métrica", "valor"], [
                { métrica: "Proyectos", valor: totalProyectos },
                { métrica: "Clientes", valor: totalClientes },
                { métrica: "Facturas", valor: totalFacturas },
                { métrica: "Pipeline", valor: valorPipeline },
                { métrica: "Facturado", valor: valorFacturado },
              ])}>Exportar CSV</Button>
            </Box>
          </Box>
        )}

        {tab === "ventas" && (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap" }}>
              {kpiCard("Pipeline", `$${Number(valorPipeline).toLocaleString("es-CO")}`, "Cotizaciones activas", "#E91E63")}
              {kpiCard("Pendientes", cotizacionesPendientes, "Por cerrar", "#FF9800")}
              {kpiCard("Conversión", cotizacionesF.length ? `${Math.round((cotizacionesF.filter((c: any) => c.estado === "aceptada").length / cotizacionesF.length) * 100)}%` : "0%", "Aceptadas / total", "#4CAF50")}
            </Box>
            <Paper sx={{ p: 2, borderRadius: 2 }}>
              <Typography variant="subtitle2" sx={{ mb: 1 }}>Pipeline por etapa</Typography>
              <Suspense fallback={chartFallback(300)}>
                <PipelineChart data={pipelinePorEtapa} height={300} color="#E91E63" />
              </Suspense>
            </Paper>
            <Button variant="outlined" startIcon={<FiDownload size={16} />} onClick={() => handleExport("dashboard_ventas.csv", ["etapa", "valor"], pipelinePorEtapa)}>Exportar CSV</Button>
          </Box>
        )}

        {tab === "proyectos" && (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap" }}>
              {kpiCard("Total", totalProyectos, "Proyectos", "#E91E63")}
              {kpiCard("Activos", proyectosActivos, "En progreso / planificación", "#2196F3")}
            </Box>
            <Paper sx={{ p: 2, borderRadius: 2 }}>
              <Typography variant="subtitle2" sx={{ mb: 1 }}>Distribución</Typography>
              <Suspense fallback={chartFallback(260)}>
                <ProyectosPie data={distribucionProyectos} height={260} />
              </Suspense>
            </Paper>
            <Button variant="outlined" startIcon={<FiDownload size={16} />} onClick={() => handleExport("dashboard_proyectos.csv", ["id", "nombre", "estado"], proyectosF.map((p: any) => ({ id: p.id, nombre: p.nombre, estado: p.estado })))}>Exportar CSV</Button>
          </Box>
        )}

        {tab === "clientes" && (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap" }}>
              {kpiCard("Total", totalClientes, "Clientes", "#2196F3")}
              {kpiCard("Activos", clientesActivos, "Con estado Activo", "#4CAF50")}
            </Box>
            <Button variant="outlined" startIcon={<FiDownload size={16} />} onClick={() => handleExport("dashboard_clientes.csv", ["id", "nombre", "estado"], clientesF.map((c: any) => ({ id: c.id, nombre: c.nombre, estado: c.estado })))}>Exportar CSV</Button>
          </Box>
        )}

        {tab === "facturacion" && (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap" }}>
              {kpiCard("Total", totalFacturas, "Emitidas", "#4CAF50")}
              {kpiCard("Pagadas", facturasPagadas, "Cobradas", "#009688")}
              {kpiCard("Vencidas", facturasVencidas, "Requieren gestión", "#f44336")}
              {kpiCard("Monto", `$${Number(valorFacturado).toLocaleString("es-CO")}`, "Suma total", "#FF9800")}
            </Box>
            <Paper sx={{ p: 2, borderRadius: 2 }}>
              <Typography variant="subtitle2" sx={{ mb: 1 }}>Facturación mensual</Typography>
              <Suspense fallback={chartFallback(300)}>
                <FacturacionChart data={facturacionMensual} height={300} color="#4CAF50" />
              </Suspense>
            </Paper>
            <Button variant="outlined" startIcon={<FiDownload size={16} />} onClick={() => handleExport("dashboard_facturacion.csv", ["id", "estado", "monto"], facturasF.map((f: any) => ({ id: f.id, estado: f.estado, monto: Number((f as any).total || (f as any).monto || 0) })))}>Exportar CSV</Button>
          </Box>
        )}

                {tab === "prospectos" && (
                  <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
                    <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap" }}>
                      {kpiCard("Total", prospectos.length, "En pipeline", "#E91E63")}
                      {kpiCard("Manual", prospectos.filter((p) => (p.fuente || "manual") === "manual").length, "Hechos en el CRM", "#2196F3")}
                      {kpiCard("CSV", prospectos.filter((p) => p.fuente === "csv").length, "Importados del CSV", "#9C27B0")}
                      {kpiCard("Enviados/Contactados", prospectos.filter((p) => ["Enviado", "Contactado"].includes(p.estado)).length, "Mensaje enviado o respuesta", "#4CAF50")}
                    </Box>
                    <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
                      {(["todo", "manual", "csv"] as const).map((f) => (
                        <ToggleButton key={f} size="small" value={f} selected={fuenteFiltro === f} onClick={() => setFuenteFiltro(f)}>
                          {f === "todo" ? "Todo" : f === "manual" ? "Manual" : "CSV"}
                        </ToggleButton>
                      ))}
                    </Box>
                    <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
                      {prospectos
                        .filter((p) => fuenteFiltro === "todo" || (p.fuente || "manual") === fuenteFiltro)
                        .map((p) => (
                          <Paper key={p.id} sx={{ p: 1.5, borderRadius: 1.5, border: "1px solid", borderColor: "divider", display: "flex", gap: 1.5, alignItems: "center", flexWrap: "wrap" }}>
                            <Box sx={{ flex: "1 1 220px" }}>
                              <Typography variant="body2" sx={{ fontWeight: 700 }}>{p.nombre}</Typography>
                              <Typography variant="caption" sx={{ color: "text.secondary" }}>{p.telefono || "Sin teléfono"} · {p.estado || "Nuevo"}</Typography>
                            </Box>
                            <Typography variant="caption" sx={{ color: (p.fuente || "manual") === "csv" ? "#9C27B0" : "#2196F3" }}>
                              {(p.fuente || "manual") === "csv" ? "CSV" : "Manual"}
                            </Typography>
                            <Typography variant="caption" sx={{ color: "text.secondary" }}>
                              {p.created_at ? new Date(p.created_at).toLocaleDateString("es-CO") : ""}
                            </Typography>
                          </Paper>
                        ))}
                      {prospectos.length === 0 && <Typography variant="body2" sx={{ color: "text.secondary" }}>No hay prospectos registrados.</Typography>}
                    </Box>
                  </Box>
                )}
              </Box>
            </Box>
          );
        }
