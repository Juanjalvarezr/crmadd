import { useEffect, useState } from "react";
import { Box, Typography } from "@mui/material";

const COLS = 8;
const ROWS = 5;

const keyframes = `
  @keyframes bloqueIn {
    0%   { opacity: 0; transform: scale(0.15) translateY(10px); }
    60%  { opacity: 1; transform: scale(1.1) translateY(0); }
    100% { opacity: 1; transform: scale(1); }
  }
  @keyframes logoIn {
    0%   { opacity: 0; transform: scale(0.7); }
    70%  { opacity: 1; transform: scale(1.04); }
    100% { opacity: 1; transform: scale(1); }
  }
  @keyframes scanDown {
    0%   { top: -170px; opacity: 0; }
    15%  { opacity: 1; }
    85%  { opacity: 1; }
    100% { top: 100%; opacity: 0; }
  }
`;

export default function IntroBloques({ onDone }: { onDone: () => void }) {
  const [out, setOut] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mq.matches) {
      onDone();
      return;
    }
    const t1 = setTimeout(() => setOut(true), 1700);
    const t2 = setTimeout(onDone, 2150);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [onDone]);

  return (
    <Box
      sx={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        background: "#05050a",
        display: "grid",
        placeItems: "center",
        overflow: "hidden",
        opacity: out ? 0 : 1,
        transition: "opacity .45s ease",
      }}
    >
      <style>{keyframes}</style>

      <Box
        sx={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(circle at 25% 20%, rgba(233,30,99,.28), transparent 45%), radial-gradient(circle at 80% 75%, rgba(156,39,176,.28), transparent 45%), radial-gradient(circle at 50% 110%, rgba(0,210,255,.18), transparent 50%)",
        }}
      />

      <Box
        sx={{
          position: "absolute",
          inset: 0,
          opacity: 0.35,
          backgroundImage:
            "linear-gradient(rgba(255,255,255,.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.05) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />

      <Box
        sx={{
          position: "absolute",
          left: 0,
          right: 0,
          height: 120,
          background: "linear-gradient(180deg, transparent, rgba(0,210,255,.5), transparent)",
          animation: "scanDown 1.9s linear infinite",
        }}
      />

      <Box
        sx={{
          position: "relative",
          width: "min(92vw, 760px)",
          aspectRatio: "16 / 9",
          display: "grid",
          gridTemplateColumns: `repeat(${COLS}, 1fr)`,
          gap: { xs: 0.6, sm: 1 },
        }}
      >
        {Array.from({ length: COLS * ROWS }).map((_, i) => {
          const col = i % COLS;
          const row = Math.floor(i / COLS);
          const delay = col * 45 + row * 55;
          const hue = i % 3 === 0 ? "#00D2FF" : i % 3 === 1 ? "#E91E63" : "#9C27B0";
          return (
            <Box
              key={i}
              sx={{
                borderRadius: { xs: 0.75, sm: 1.25 },
                background: `linear-gradient(145deg, ${hue}, ${hue}aa)`,
                opacity: 0,
                animation: `bloqueIn .55s cubic-bezier(.2,.8,.2,1) ${delay}ms both`,
              }}
            />
          );
        })}
      </Box>

      <Box
        sx={{
          position: "absolute",
          inset: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 1.5,
          opacity: out ? 0 : 1,
          transition: "opacity .4s ease",
        }}
      >
        <Box
          sx={{
            width: { xs: 84, sm: 110 },
            height: { xs: 84, sm: 110 },
            borderRadius: 4,
            display: "grid",
            placeItems: "center",
            fontSize: { xs: 34, sm: 44 },
            fontWeight: 900,
            color: "#fff",
            background: "linear-gradient(135deg,#E91E63,#9C27B0)",
            boxShadow: "0 24px 70px rgba(233,30,99,.45)",
            animation: "logoIn .6s cubic-bezier(.2,.8,.2,1) .55s both",
          }}
        >
          DD
        </Box>
        <Typography
          sx={{
            fontWeight: 800,
            letterSpacing: "-.02em",
            fontSize: { xs: "1.1rem", sm: "1.5rem" },
          }}
        >
          DESEO DIGITAL
        </Typography>
        <Typography
          sx={{
            color: "#bbb",
            fontSize: { xs: ".7rem", sm: ".8rem" },
            letterSpacing: ".35em",
            textTransform: "uppercase",
          }}
        >
          Agencia Inteligente
        </Typography>
      </Box>
    </Box>
  );
}