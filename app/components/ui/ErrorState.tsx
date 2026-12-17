import React from "react";
import { Box, Typography, Button } from "@mui/material";
import { FiAlertCircle, FiRefreshCw } from "react-icons/fi";
import { BRAND, RADII, MOTION } from "../../theme";

interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  retryLabel?: string;
  compact?: boolean;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = "Algo salió mal",
  message = "No pudimos cargar esta sección. Intenta de nuevo.",
  onRetry,
  retryLabel = "Reintentar",
  compact = false,
}) => (
  <Box sx={{ display: "flex", justifyContent: "center", py: compact ? 2 : 6, px: 2 }}>
    <Box
      sx={{
        maxWidth: 420,
        width: "100%",
        textAlign: "center",
        p: 3,
        borderRadius: `${RADII.lg}px`,
        border: "1px solid",
        borderColor: "divider",
        bgcolor: "background.paper",
      }}
    >
      <FiAlertCircle size={32} color={BRAND.error} style={{ marginBottom: 8 }} />
      <Typography variant={compact ? "subtitle1" : "h6"} sx={{ fontWeight: 700, mb: 0.5 }}>
        {title}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        {message}
      </Typography>
      {onRetry && (
        <Button
          variant="contained"
          size="small"
          onClick={onRetry}
          startIcon={<FiRefreshCw size={14} />}
          sx={{
            borderRadius: `${RADII.sm}px`,
            transition: `all ${MOTION.base} ${MOTION.ease}`,
          }}
        >
          {retryLabel}
        </Button>
      )}
    </Box>
  </Box>
);