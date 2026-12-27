import { useState } from "react";
import { useAppointments } from "./useAppointments";
import { errorMessage, notifyError, refreshQuietly } from "../utils/errors";

export function useAppointmentModal(refreshParents) {
  const {
    editAppointment,
    setEditAppointment,

    saveAppointment,
    updateAppointment,
    deleteAppointment,
  } = useAppointments();

  const [showAppointmentModal, setShowAppointmentModal] = useState(false);

  const closeModal = () => {
    setShowAppointmentModal(false);
    setEditAppointment(null);
  };

  // Handler pour enregistrer un rendez-vous
  const handleSaveAppointment = async (data) => {
    await saveAppointment(data);
    await refreshQuietly(refreshParents);
    closeModal();
  };

  // Handler pour supprimer un rendez-vous
  const handleDeleteAppointment = async (data) => {
    await deleteAppointment(data);
    await refreshQuietly(refreshParents);
    closeModal();
  };

  // Handler pour éditer un rendez-vous (remplace handleEditAppointment)
  const handleEditAppointment = async (appointment) => {
    setEditAppointment({
      ...appointment,
      start: appointment.start,
      end: appointment.end,
      title: appointment.title || "",
      animalId: appointment.animalId || null,
      comment: appointment.comment || "",
      tarif: appointment.tarif || null,
    });
    setShowAppointmentModal(true);
  };

  // Handler pour créer un créneau
  const handleCreateSlot = async (slotInfo) => {
    setEditAppointment({
      start: slotInfo.start,
      end: slotInfo.end,
      title: "",
      animalId: null,
    });
    setShowAppointmentModal(true);
  };

  const handleEventDrop = async (data) => {
    try {
      await updateAppointment(data);
    } catch (error) {
      notifyError(errorMessage(error, "Le rendez-vous n'a pas été déplacé."));
    }
    await refreshQuietly(refreshParents);
  };

  return {
    showAppointmentModal,
    editAppointment,
    closeModal,
    handleSaveAppointment,
    handleDeleteAppointment,
    handleEditAppointment,
    handleCreateSlot,
    handleEventDrop,
    setEditAppointment,
  };
}