import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';

// Shown once: the server only keeps a digest of these codes
export default function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const download = () => {
    const url = URL.createObjectURL(new Blob([`Codes de secours Canicoif\n\n${codes.join('\n')}\n`], { type: 'text/plain' }));
    Object.assign(document.createElement('a'), { href: url, download: 'canicoif-codes-de-secours.txt' }).click();
    URL.revokeObjectURL(url);
  };
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Alert severity="warning">Garder ces codes de secours hors du téléphone : ils ne seront plus affichés. Chacun remplace une fois le code à 6 chiffres.</Alert>
      <Box component="ul" aria-label="Codes de secours" sx={{ m: 0, p: 0, listStyle: 'none', columnCount: 2, fontSize: 16, fontFamily: 'monospace', lineHeight: 1.8 }}>
        {codes.map((code) => <li key={code}>{code}</li>)}
      </Box>
      <Button onClick={download}>Télécharger</Button>
      <Button variant="contained" color="primary" onClick={onDone}>J'ai noté les codes</Button>
    </Box>
  );
}
