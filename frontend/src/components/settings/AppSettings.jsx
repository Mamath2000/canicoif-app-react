import { useEffect, useState } from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import FormControlLabel from "@mui/material/FormControlLabel";
import Stack from "@mui/material/Stack";
import Switch from "@mui/material/Switch";
import TextField from "@mui/material/TextField";
import axios from "../../utils/axios";
import { errorMessage } from "../../utils/errors";

export default function AppSettings() {
  const [settings, setSettings] = useState(null);
  const [days, setDays] = useState("");
  const [error, setError] = useState("");

  const show = ({ data }) => { setSettings(data); setDays(String(data.trustedDeviceDays)); };
  useEffect(() => {
    axios.get("/api/settings").then(show, (err) => setError(errorMessage(err, "Les paramètres n'ont pas été chargés.")));
  }, []);

  const save = async (changes) => {
    setError("");
    try {
      show(await axios.post("/api/settings", changes));
    } catch (err) {
      setError(errorMessage(err, "Le paramètre n'a pas été enregistré."));
    }
  };

  return (
    <Stack spacing={2} alignItems="flex-start">
      <h2>Paramètres de l'application</h2>
      {error && <Alert severity="error">{error}</Alert>}
      {settings && (
        <>
          <FormControlLabel
            control={<Switch checked={settings.showStatsFlag} onChange={(e) => save({ showStatsFlag: e.target.checked })} />}
            label="Activer les statistiques"
          />
          <FormControlLabel
            control={<Switch checked={settings.require2fa} onChange={(e) => save({ require2fa: e.target.checked })} />}
            label="Double authentification obligatoire (possible quand tous les comptes l'ont activée)"
          />
          <Stack direction="row" spacing={1} alignItems="flex-start" component="form" onSubmit={(e) => { e.preventDefault(); save({ trustedDeviceDays: Number(days) }); }}>
            <TextField
              label="Confiance d'un appareil (jours)"
              type="number"
              size="small"
              value={days}
              onChange={(e) => setDays(e.target.value)}
              helperText="De 1 à 90. S'applique aussi aux appareils déjà enregistrés."
              slotProps={{ htmlInput: { min: 1, max: 90 } }}
              sx={{ width: 300 }}
            />
            <Button type="submit" disabled={days === String(settings.trustedDeviceDays)}>Enregistrer</Button>
          </Stack>
        </>
      )}
    </Stack>
  );
}
