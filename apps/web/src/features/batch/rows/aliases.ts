/** Names a header may carry for a field, besides the field's own key. */
export const ALIASES: Readonly<Record<string, readonly string[]>> = {
  ssid: ["ssid", "red", "network", "wifi", "nombre de red", "network name"],
  password: ["password", "contrasena", "clave", "pass", "passphrase"],
  firstName: ["first name", "nombre", "nombres", "name", "given name"],
  lastName: ["last name", "apellido", "apellidos", "surname", "family name"],
  organization: ["organization", "organisation", "company", "empresa", "organizacion"],
  title: ["title", "job title", "cargo", "puesto"],
  mobile: ["mobile", "movil", "celular", "telefono", "phone", "cell"],
  workPhone: ["work phone", "telefono de trabajo", "telefono trabajo"],
  email: ["email", "e-mail", "correo", "correo electronico", "mail"],
  website: ["website", "web", "sitio web", "sitio", "url", "pagina web"],
  street: ["street", "direccion", "calle", "address"],
  locality: ["city", "ciudad", "locality", "localidad"],
  region: ["region", "state", "estado", "provincia"],
  postalCode: ["postal code", "zip", "codigo postal", "cp"],
  addressCountry: ["country", "pais"],
  note: ["note", "notes", "nota", "notas"],
};
