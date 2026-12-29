import api from "./api";

export const clientesService = {
    getAll: () => api.get("/clientes"),
    create: (data) => api.post("/clientes", data),
    update: (id, data) => api.put(`/clientes/${id}`, data),
    remove: (id) => api.delete(`/clientes/${id}`),
};

export const CONDICIONES_IVA = {
    1: "IVA Responsable Inscripto",
    6: "Responsable Monotributo",
    4: "IVA Sujeto Exento",
    5: "Consumidor Final",
    13: "Monotributista Social",
};
