import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";

// Shown once: the server only keeps a digest of these codes
export default function RecoveryCodes({ codes, onDone }) {
  const text = codes.join("\n");
  const download = () => {
    const url = URL.createObjectURL(new Blob([`Codes de secours Canicoif\n\n${text}\n`], { type: "text/plain" }));
    Object.assign(document.createElement("a"), { href: url, download: "canicoif-codes-de-secours.txt" }).click();
    URL.revokeObjectURL(url);
  };

  return (
    <Stack spacing={2}>
      <Alert severity="warning">
        Garder ces codes de secours hors du téléphone : ils ne seront plus affichés. Chacun remplace une fois le code à 6 chiffres.
      </Alert>
      <Box component="pre" aria-label="Codes de secours" sx={{ m: 0, columnCount: 2, fontSize: 16 }}>{text}</Box>
      <Button variant="outlined" onClick={download}>Télécharger</Button>
      <Button variant="contained" onClick={onDone}>J'ai noté les codes</Button>
    </Stack>
  );
}
