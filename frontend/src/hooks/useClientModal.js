import { useState } from "react";
import { useClients } from "./useClients";
import { refreshQuietly } from "../utils/errors";

export function useClientModal(refreshParents) {

    const [showClientModal, setShowClientModal] = useState(false);
    const [animalMode, setAnimalMode] = useState(false);

    const {
    editClient,
    setEditClient,
    saveClient,
    fetchClientById,
    } = useClients();

    const openModal = async (client = null, addAnimalMode = false) => {
        setAnimalMode(addAnimalMode);

        if (!client || !client._id) {
            setEditClient(null);
            setShowClientModal(true);
        } else {
            await fetchClientById(client._id, true, true)
            setShowClientModal(true);
        }

    };

    // Ferme la modale et réinitialise les états
    const closeModal = () => {
        setShowClientModal(false);
        setEditClient(null);
    };

    const handleSaveClient = async (clientData) => {
        await saveClient(clientData);
        await refreshQuietly(refreshParents, clientData);
    };

    return {
        editClient,
        showClientModal,
        setShowClientModal,
        animalMode,
        openModal,
        closeModal,
        handleSaveClient,
    };
}