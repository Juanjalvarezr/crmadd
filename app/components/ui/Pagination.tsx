import React from "react";
import { Box, Pagination as MuiPagination, TablePagination as MuiTablePagination } from "@mui/material";
import { RADII, MOTION } from "../../theme";

interface PaginationProps {
  pageCount: number;
  page: number; // 1-based
  onChange: (page: number) => void;
  color?: "primary" | "secondary" | "standard";
  siblingCount?: number;
}

export const Pagination: React.FC<PaginationProps> = ({
  pageCount,
  page,
  onChange,
  color = "primary",
  siblingCount = 1,
}) => (
  <Box sx={{ display: "flex", justifyContent: "center", py: 1 }}>
    <MuiPagination
      count={Math.max(1, pageCount)}
      page={page}
      color={color}
      siblingCount={siblingCount}
      boundaryCount={1}
      onChange={(_e, value) => onChange(value)}
      sx={{
        borderRadius: `${RADII.md}px`,
        "& .Mui-selected": { bgcolor: "primary.main", color: "primary.contrastText" },
        transition: `all ${MOTION.base} ${MOTION.ease}`,
      }}
    />
  </Box>
);

interface TablePaginationProps {
  total: number;
  page: number; // 1-based
  rowsPerPage: number;
  onPageChange: (page: number) => void;
  onRowsPerPageChange: (size: number) => void;
}

export const TablePagination: React.FC<TablePaginationProps> = ({
  total,
  page,
  rowsPerPage,
  onPageChange,
  onRowsPerPageChange,
}) => (
  <MuiTablePagination
    component="div"
    count={total}
    page={Math.max(0, page - 1)}
    rowsPerPage={rowsPerPage}
    onPageChange={(_e, next) => onPageChange(next + 1)}
    onRowsPerPageChange={(e) => onRowsPerPageChange(parseInt(String(e.target.value), 10))}
    labelRowsPerPage="Filas por página"
    sx={{ borderTop: "1px solid", borderColor: "divider" }}
  />
);
