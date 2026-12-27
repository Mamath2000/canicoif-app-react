import { useState, useEffect } from "react";
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import Box from '@mui/material/Box';
import Pagination from '@mui/material/Pagination';
import Alert from '@mui/material/Alert';

import ESPECES from '../data/espece.json';
import TAILLES from '../data/taille.json';
import COMPORTEMENTS from '../data/comportement.json';

import { useAppointments } from "../hooks/useAppointments";
import { errorMessage } from "../utils/errors";


const emptyAnimal = {
  nom: "",
  espece: "",
  dateNaissance: "",
  race: "",
  taille: "",
  couleur: "",
  comportement: "",
  activiteDefault: "",
  tarif: "",
  decede: false
};

export default function AnimalModal({
  open,
  onClose,
  onSaved,
  editAnimal,
  isEditAnimal,
}) {
  const [form, setForm] = useState(emptyAnimal);
  const [animalAppointments, setAnimalAppointments] = useState([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setError("");
    // On ne met à jour le form que si open passe à true
    if (open) {
      setForm(editAnimal ? { ...emptyAnimal, ...editAnimal } : emptyAnimal);
    }
    setAnimalAppointments(editAnimal?.appointments || []);

  }, [open, editAnimal]);

const {
    saveAppointment,
  } = useAppointments();

  
  useEffect(() => {
    const safeAppointments = Array.isArray(animalAppointments) ? animalAppointments : [];
    setAppointmentEdits(
      safeAppointments
        .sort((a, b) => new Date(b.start) - new Date(a.start))
        .map(appointment => ({
          ...appointment,
          comment: appointment.comment || "",
          tarif: appointment.tarif || ""
        }))
    );
  }, [animalAppointments, open]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm(f => ({
      ...f,
      [name]: type === "checkbox" ? checked : value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.nom || !form.espece || saving) {
      return;
    }
    // Détecte les rendez-vous modifiés
    const appointmentToUpdate = appointmentEdits.filter(edit => {
      const original = animalAppointments.find(a => a._id === edit._id);
      return (
        original &&
        (edit.comment !== original.comment || 
          (edit.tarif ? Number(edit.tarif) : 0) != (original.tarif ? Number(original.tarif) : 0))
      );
    });

    // Met à jour les rendez-vous modifiés
    setSaving(true);
    setError("");
    try {
      for (const appointment of appointmentToUpdate) {
        await saveAppointment({
          _id: appointment._id,
          comment: appointment.comment,
          tarif: appointment.tarif === "" ? null : Number(appointment.tarif),
        });
      }
      // Enregistre l'animal (envoie le champ tarif)
      await onSaved?.({ ...form, tarif: form.tarif ? Number(form.tarif) : null });
    } catch (err) {
      setError(errorMessage(err, "L'animal n'a pas été enregistré."));
    } finally {
      setSaving(false);
    }
  };

  // Pour gérer l'édition locale des rendez-vous
  const [appointmentEdits, setAppointmentEdits] = useState([]);
  const [appointmentsPage, setAppointmentsPage] = useState(1);
  const APPOINTMENTS_PER_PAGE = 6;

  useEffect(() => {
    setAppointmentsPage(1);
  }, [animalAppointments, open]);

  // Pagination des rendez-vous
  const paginatedAppointments = appointmentEdits.slice(
    (appointmentsPage - 1) * APPOINTMENTS_PER_PAGE,
    appointmentsPage * APPOINTMENTS_PER_PAGE
  );

  const handleAppointmentChange = (idx, field, value) => {
    setAppointmentEdits(appointmentEdits =>
      appointmentEdits.map((appointment, i) =>
        i === idx ? { ...appointment, [field]: value } : appointment
      )
    );
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth={isEditAnimal ? "lg" : "sm"}
      fullWidth
      disableEnforceFocus
    >
      <DialogTitle>{isEditAnimal ? "Modifier l'animal" : "Ajouter un animal"}</DialogTitle>
      <form onSubmit={handleSubmit}>
        <DialogContent>
          <Box sx={{ display: "flex" }}>
            {/* Colonne gauche : formulaire */}
            <Box sx={{ flex: 1, pr: 2 }}>
              {/* Ligne 1 : Nom et Espèce */}
              <Box sx={{ display: "flex", gap: 2, mt: 1 }}>
                <TextField
                  label="Nom"
                  name="nom"
                  value={form.nom}
                  onChange={handleChange}
                  size="small"
                  required
                  sx={{ flex: 3 }}
                />
                <TextField
                  select
                  label="Espèce"
                  name="espece"
                  value={form.espece || ""}
                  onChange={handleChange}
                  size="small"
                  required
                  sx={{ width: 140 }}
                >
                  {ESPECES.map(opt => (
                    <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>
                  ))}
                </TextField>
              </Box>
              {/* Ligne 2 : Description (simple ligne) + Tarif */}
              <Box sx={{ display: "flex", gap: 2, mt: 1 }}>
                <TextField
                  label="Activité / Description"
                  name="activiteDefault"
                  value={form.activiteDefault || ""}
                  onChange={handleChange}
                  size="small"
                  fullWidth
                  sx={{ flex: 3 }}
                  inputProps={{ maxLength: 80 }}
                />
                <TextField
                  label="Tarif (€)"
                  name="tarif"
                  type="number"
                  value={form.tarif || ""}
                  onChange={handleChange}
                  size="small"
                  sx={{ width: 140 }}
                />
              </Box>
              {/* Ligne 3 : Race, Taille, Couleur */}
              <Box sx={{ display: "flex", gap: 2, mt: 1 }}>
                <TextField
                  label="Race"
                  name="race"
                  value={form.race || ""}
                  onChange={handleChange}
                  size="small"
                  sx={{ flex: 2, minWidth: 100 }}
                />
                <TextField
                  select
                  label="Taille"
                  name="taille"
                  value={form.taille || ""}
                  onChange={handleChange}
                  size="small"
                  sx={{ flex: 1, minWidth: 80 }}
                >
                  {TAILLES.map(opt => (
                    <MenuItem key={opt} value={opt}>{opt}</MenuItem>
                  ))}
                </TextField>
                <TextField
                  label="Couleur"
                  name="couleur"
                  value={form.couleur || ""}
                  onChange={handleChange}
                  size="small"
                  sx={{ flex: 2, minWidth: 100 }}
                />
              </Box>
              {/* Ligne 4 : Comportement */}
              <TextField
                select
                label="Comportement"
                name="comportement"
                value={form.comportement || ""}
                onChange={handleChange}
                size="small"
                sx={{ mt: 1, minWidth: 120 }}
                fullWidth
              >
                {COMPORTEMENTS.map(opt => (
                  <MenuItem key={opt} value={opt}>{opt}</MenuItem>
                ))}
              </TextField>
              {/* Ligne 5 : Date de naissance et Décédé */}
              <Box sx={{ display: "flex", alignItems: "center", gap: 2, mt: 1 }}>
                <TextField
                  label="Date de naissance"
                  name="dateNaissance"
                  type="date"
                  value={form.dateNaissance ? form.dateNaissance.slice(0, 10) : ""}
                  onChange={handleChange}
                  size="small"
                  InputLabelProps={{ shrink: true }}
                  sx={{ flex: 1 }}
                />
                <label style={{ marginLeft: "auto", display: "flex", alignItems: "center" }}>
                  <input
                    type="checkbox"
                    name="decede"
                    checked={!!form.decede}
                    onChange={handleChange}
                    style={{ marginRight: 4 }}
                  />
                  Décédé
                </label>
              </Box>
            </Box>
            {/* Colonne droite : rendez-vous (affichée seulement en édition) */}
            {isEditAnimal && (
              <Box sx={{ flex: 1, pl: 2, borderLeft: "1px solid #eee", minHeight: 320, display: "flex", alignItems: "flex-start", justifyContent: "flex-start", flexDirection: "column" }}>
                <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 8 }}>Rendez-vous de l'animal</div>
                {paginatedAppointments.length === 0 ? (
                  <span style={{ color: "#bbb" }}>Aucun rendez-vous</span>
                ) : (
                  paginatedAppointments.map((appointment, idx) => {
                    const globalIdx = (appointmentsPage - 1) * APPOINTMENTS_PER_PAGE + idx;
                    return (
                      <Box key={appointment._id || globalIdx} sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1, width: "100%" }}>
                        <TextField
                          label="Date"
                          value={appointment.start ? new Date(appointment.start).toLocaleDateString("fr-FR") : ""}
                          size="small"
                          InputProps={{ readOnly: true }}
                          sx={{ width: 110 }}
                        />
                        <TextField
                          label="Activité"
                          value={appointment.comment || ""}
                          onChange={e => handleAppointmentChange(globalIdx, "comment", e.target.value)}
                          size="small"
                          fullWidth
                          sx={{ flex: 3 }}
                          inputProps={{ maxLength: 80 }}
                        />
                        <TextField
                          label="Tarif (€)"
                          type="number"
                          value={appointment.tarif}
                          onChange={e => handleAppointmentChange(globalIdx, "tarif", e.target.value)}
                          size="small"
                          sx={{ width: 90 }}
                        />
                      </Box>
                    );
                  })
                )}
                {/* Pagination */}
                {appointmentEdits.length > APPOINTMENTS_PER_PAGE && (
                  <Pagination
                    count={Math.ceil(appointmentEdits.length / APPOINTMENTS_PER_PAGE)}
                    page={appointmentsPage}
                    onChange={(_, value) => setAppointmentsPage(value)}
                    size="small"
                    sx={{ mt: 1, alignSelf: "center" }}
                  />
                )}
              </Box>
            )}
          </Box>
          {error && <Alert severity="error" sx={{ mt: 1 }}>{error}</Alert>}
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Annuler</Button>
          <Button
            type="submit"
            disabled={!form.nom || !form.espece || saving}
            variant="contained"
          >
            {isEditAnimal ? "Enregistrer" : "Ajouter"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}