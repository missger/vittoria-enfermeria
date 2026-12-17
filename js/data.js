/* Datos de demostración — enfermeras ficticias, fotos genéricas de Unsplash */
window.VITTORIA = {
  empresa: {
    nombre: "Vittoria Care Enfermería",
    rut: "76.404.219-2",
    direccion: "Av. Isabel La Católica 4139, Las Condes",
    telefono: "+56 9 6825 6765",
    instagram: "enfermeriavittoria",
    facebook: "Vittoriacare"
  },

  // Datos de transferencia DE EJEMPLO (se reemplazan por los reales al lanzar)
  banco: {
    banco: "Banco Ejemplo",
    tipo: "Cuenta Corriente",
    numero: "0000-0000-00",
    titular: "Vittoria Enfermería (ejemplo)",
    rut: "11.111.111-1",
    email: "pagos@ejemplo.cl"
  },

  servicios: {
    iny: {
      id: "iny", nombre: "Inyectables a domicilio", corto: "Inyectables",
      precio: 15000, unidad: "por visita", duracion: "30 a 45 min",
      icono: "💉", img: "img/servicios/inyectables.jpg",
      desc: "Administración intramuscular, subcutánea o endovenosa con receta médica vigente. Vacunas, antibióticos, anticoagulantes, vitamina B12 y más.",
      receta: true
    },
    am: {
      id: "am", nombre: "Cuidado del adulto mayor", corto: "Adulto mayor",
      precio: 40000, unidad: "por turno día", duracion: "turno de 8 horas",
      icono: "🤍", img: "img/servicios/adulto-mayor.jpg",
      desc: "Acompañamiento, higiene y confort, control de signos vitales, administración de medicamentos según indicación médica y apoyo a la familia.",
      receta: false
    },
    rn: {
      id: "rn", nombre: "Cuidado del recién nacido", corto: "Recién nacido",
      precio: 35000, unidad: "por visita", duracion: "visita de 3 horas",
      icono: "👶", img: "img/servicios/recien-nacido.jpg",
      desc: "Apoyo en lactancia, baño y muda, cuidado del cordón umbilical, control de peso y signos de alerta, y acompañamiento a la mamá en casa.",
      receta: false
    }
  },

  comunas: {
    "Providencia": { lat: -33.4314, lng: -70.6093 },
    "Las Condes": { lat: -33.4120, lng: -70.5750 },
    "La Reina":   { lat: -33.4460, lng: -70.5500 }
  },

  horarios: ["08:00", "10:00", "12:00", "14:00", "16:00", "18:00"],

  enfermeras: [
    { id: "e1", nombre: "Camila Rojas", genero: "f", comuna: "Providencia", lat: -33.4262, lng: -70.6145, anios: 8, nota: 4.9, resenas: 124, foto: "img/enfermeras/e1.jpg", servicios: ["iny", "am", "rn"], bio: "Enfermera universitaria con experiencia en atención domiciliaria y pediatría. Le encanta enseñar a las familias." },
    { id: "e2", nombre: "Francisca Muñoz", genero: "f", comuna: "Las Condes", lat: -33.4155, lng: -70.5930, anios: 12, nota: 4.8, resenas: 201, foto: "img/enfermeras/e2.jpg", servicios: ["iny", "am"], bio: "Especialista en geriatría y manejo de pacientes con dependencia moderada y severa." },
    { id: "e3", nombre: "Patricia Soto", genero: "f", comuna: "La Reina", lat: -33.4460, lng: -70.5560, anios: 22, nota: 5.0, resenas: 312, foto: "img/enfermeras/e3.jpg", servicios: ["iny", "am"], bio: "Más de 20 años cuidando adultos mayores. Paciente, cálida y muy prolija." },
    { id: "e4", nombre: "Matías González", genero: "m", comuna: "Providencia", lat: -33.4335, lng: -70.6230, anios: 6, nota: 4.8, resenas: 87, foto: "img/enfermeras/e4.jpg", servicios: ["iny", "am"], bio: "Enfermero con experiencia en urgencias y tratamientos inyectables domiciliarios." },
    { id: "e5", nombre: "Valentina Díaz", genero: "f", comuna: "La Reina", lat: -33.4400, lng: -70.5400, anios: 9, nota: 4.9, resenas: 143, foto: "img/enfermeras/e5.jpg", servicios: ["iny", "rn"], bio: "Enfermera neonatal y consultora de lactancia. Acompaña los primeros días en casa." },
    { id: "e6", nombre: "Javiera Contreras", genero: "f", comuna: "Las Condes", lat: -33.4080, lng: -70.5680, anios: 7, nota: 4.7, resenas: 96, foto: "img/enfermeras/e6.jpg", servicios: ["am", "rn"], bio: "Experiencia en cuidados maternos, puerperio y recién nacidos prematuros." },
    { id: "e7", nombre: "Daniela Silva", genero: "f", comuna: "Providencia", lat: -33.4380, lng: -70.6050, anios: 5, nota: 4.9, resenas: 68, foto: "img/enfermeras/e7.jpg", servicios: ["iny", "rn"], bio: "Enfermera pediátrica. Vacunas, inyectables y controles de recién nacido." },
    { id: "e8", nombre: "Constanza Morales", genero: "f", comuna: "Las Condes", lat: -33.3990, lng: -70.5480, anios: 11, nota: 4.9, resenas: 178, foto: "img/enfermeras/e8.jpg", servicios: ["iny", "am", "rn"], bio: "Enfermera coordinadora de turnos. Atención integral para toda la familia." },
    { id: "e9", nombre: "Joaquín Fuentes", genero: "m", comuna: "La Reina", lat: -33.4530, lng: -70.5700, anios: 4, nota: 4.7, resenas: 52, foto: "img/enfermeras/e9.jpg", servicios: ["iny", "am"], bio: "Enfermero con experiencia en rehabilitación y cuidado postoperatorio del adulto mayor." }
  ]
};
