import type { CautionCode, IssueCode, WarningCode } from "@quiet-render/payloads";
import { defineMessages } from "../define";

export const issues = defineMessages<IssueCode>("issue", {
  es: {
    required: "Completa este campo.",
    too_long: "Es demasiado largo: caben hasta {max} caracteres, menos si hay tildes o emojis.",
    out_of_range: "Debe estar entre {min} y {max}.",
    not_a_number: "Escribe un número.",
    "text.control_character":
      "Hay un carácter de control que no se ve ({codePoint}). Bórralo y vuelve a escribir el texto.",
    "text.bidi_control":
      "Hay un carácter que invierte la dirección del texto ({codePoint}) y puede disfrazar lo que dice. Bórralo.",
    "text.newline_not_allowed": "Este campo no admite saltos de línea.",
    "url.invalid": "Esto no parece un enlace. Revisa que esté completo, como ejemplo.com/carta.",
    "url.dangerous_scheme":
      "Este tipo de enlace puede ejecutar código o abrir archivos del teléfono. No generamos un QR con él.",
    "wifi.wpa_password_length": "La contraseña debe tener entre {min} y {max} caracteres.",
    "wifi.wep_key_length":
      "Una clave WEP tiene 5 o 13 caracteres, o 10 o 26 dígitos hexadecimales (0-9 y A-F).",
    "phone.invalid_characters": "Usa solo números, espacios, guiones, paréntesis y el signo +.",
    "phone.invalid_length": "El número tiene muy pocos o demasiados dígitos.",
    "phone.country_code_required": "Agrega el código de país, por ejemplo +51.",
    "phone.unknown_country":
      "No tenemos el formato de ese país. Escribe el número con su código, por ejemplo +51.",
    "email.invalid_address": "Revisa «{address}»: un correo se ve como nombre@ejemplo.com.",
    "event.invalid_date": "Esa fecha no existe.",
    "event.invalid_time": "Esa hora no existe.",
    "event.end_before_start": "El evento termina antes de empezar.",
    "event.invalid_time_zone": "Esa zona horaria no existe.",
    "vcard.name_required": "Escribe un nombre o una empresa.",
    payment_payload_refused:
      "Esto es un código de pago. Quiet Render no genera QR de pago: pídeselo a tu banco o billetera.",
  },
  en: {
    required: "Fill in this field.",
    too_long: "Too long: it fits up to {max} characters, fewer with accents or emoji.",
    out_of_range: "Must be between {min} and {max}.",
    not_a_number: "Enter a number.",
    "text.control_character":
      "There is an invisible control character ({codePoint}). Delete it and type the text again.",
    "text.bidi_control":
      "A character reverses the text direction ({codePoint}) and can disguise what it says. Delete it.",
    "text.newline_not_allowed": "This field can't contain line breaks.",
    "url.invalid":
      "This doesn't look like a link. Check that it is complete, like example.com/menu.",
    "url.dangerous_scheme":
      "This kind of link can run code or open files on the phone. We don't make a QR code for it.",
    "wifi.wpa_password_length": "The password must be {min} to {max} characters long.",
    "wifi.wep_key_length":
      "A WEP key is 5 or 13 characters long, or 10 or 26 hexadecimal digits (0-9 and A-F).",
    "phone.invalid_characters": "Use only digits, spaces, dashes, brackets and the + sign.",
    "phone.invalid_length": "The number has too few or too many digits.",
    "phone.country_code_required": "Add the country code, for example +51.",
    "phone.unknown_country":
      "We don't have that country's format. Type the number with its code, for example +51.",
    "email.invalid_address": "Check “{address}”: an email address looks like name@example.com.",
    "event.invalid_date": "That date doesn't exist.",
    "event.invalid_time": "That time doesn't exist.",
    "event.end_before_start": "The event ends before it starts.",
    "event.invalid_time_zone": "That time zone doesn't exist.",
    "vcard.name_required": "Fill in a name or a company.",
    payment_payload_refused:
      "This is a payment code. Quiet Render doesn't make payment QR codes: ask your bank or wallet for one.",
  },
});

export const warnings = defineMessages<WarningCode>("warning", {
  es: {
    "text.invisible_character":
      "Hay un carácter que no se ve ({codePoint}). Si no lo pusiste a propósito, bórralo.",
    "text.bidi_mark":
      "Hay una marca de dirección de texto ({codePoint}). Si no escribes en árabe o hebreo, bórrala.",
    "text.interpreted_as_other_type":
      "El teléfono no mostrará este texto: lo abrirá como enlace, WiFi, mensaje o llamada.",
    "url.scheme_added": "Agregamos https:// al inicio.",
    "url.reencoded":
      "Codificamos los espacios y las letras con tilde para que todo teléfono lo abra.",
    "url.unparseable": "Esto no se puede leer como un enlace.",
    "url.dangerous_scheme":
      "Un enlace {scheme}: puede ejecutar código o abrir archivos del teléfono. No lo abras.",
    "url.non_web_scheme": "Un enlace {scheme}: abre una app, no una página web.",
    "url.insecure_http": "El enlace usa http:// sin cifrado. Si el sitio lo permite, usa https://.",
    "url.credentials":
      "El enlace lleva un usuario antes del dominio. Es un truco común para disfrazar a dónde va.",
    "url.backslash":
      "El enlace tiene una barra invertida (\\) antes de la ruta. Cada teléfono la lee distinto, así que puede abrir otro sitio: es un truco para disfrazar a dónde va.",
    "url.ip_host": "El enlace va a una dirección IP y no a un dominio con nombre.",
    "url.local_host":
      "El enlace va a una dirección de red local ({host}). Solo abrirá en un teléfono conectado a esa misma red.",
    "url.non_standard_port": "El enlace usa el puerto {port}, que no es el habitual.",
    "url.idn_host":
      "El dominio tiene letras fuera del alfabeto básico: {host}. Revisa que sea el tuyo.",
    "url.mixed_script":
      "«{label}» mezcla alfabetos distintos. Así se imitan dominios conocidos: revísalo letra por letra.",
    "url.confusable_host":
      "«{label}» está escrito con letras de otro alfabeto que imitan a «{looksLike}».",
    "url.invisible_characters": "El enlace tiene caracteres que no se ven.",
    "url.bidi_control": "El enlace tiene caracteres que invierten la dirección del texto.",
    "url.long":
      "El enlace tiene {length} caracteres. El QR saldrá denso y habrá que imprimirlo más grande.",
    "url.shortener":
      "Es un enlace acortado: quien escanee no verá a dónde va, y dejará de funcionar si el acortador lo borra.",
    "url.suspicious_tld":
      "Los dominios .{tld} se usan mucho en estafas. Revisa que sea el correcto.",
    "url.brand_lookalike": "El dominio imita a {brand}, pero no es su sitio oficial.",
    "url.brand_unofficial_domain":
      "El enlace nombra a {brand}, pero no está en su dominio oficial.",
    "wifi.wep_insecure": "WEP ya no protege la red. Si puedes, cambia el router a WPA2 o WPA3.",
    "wifi.open_network":
      "La red no tiene contraseña: cualquiera cerca puede conectarse y ver lo que no esté cifrado.",
    "wifi.password_ignored":
      "La red está marcada como abierta, así que la contraseña no se incluye.",
    "wifi.password_hex_key":
      "La contraseña son {digits} dígitos hexadecimales: los teléfonos la usarán como clave directa.",
    "wifi.password_non_ascii":
      "La contraseña tiene tildes, eñes o símbolos especiales. Algunos equipos la rechazan.",
    "wifi.leading_trailing_space":
      "Hay espacios al inicio o al final. Revisa que de verdad sean parte del nombre o la contraseña.",
    "phone.no_country_code":
      "El número no tiene código de país: solo funcionará dentro del mismo país.",
    "phone.unusual_length": "El número tiene una cantidad de dígitos poco común para ese país.",
    "phone.default_country_applied": "Agregamos el código de {country}.",
    "phone.service_code":
      "Marca un código de servicio con * o #, como los que desvían tus llamadas a otro número. Así se roban cuentas de WhatsApp y bancos.",
    "phone.not_mobile":
      "Parece un teléfono fijo. WhatsApp solo abrirá el chat si ese número tiene una cuenta.",
    "sms.multipart": "El mensaje se enviará en {segments} SMS.",
    "geo.null_island": "Las coordenadas 0, 0 están en medio del océano. ¿Falta poner la ubicación?",
    "geo.pole_longitude_ignored": "En un polo la longitud no cuenta, así que la dejamos en 0.",
    "event.floating_time": "La hora se leerá en la zona horaria del teléfono que escanee.",
    "event.no_end": "El evento no tiene hora de fin.",
    "event.past": "Este evento ya pasó. Revisa la fecha.",
  },
  en: {
    "text.invisible_character":
      "There is a character you can't see ({codePoint}). Delete it unless you added it on purpose.",
    "text.bidi_mark":
      "There is a text direction mark ({codePoint}). Delete it unless you write in Arabic or Hebrew.",
    "text.interpreted_as_other_type":
      "Phones won't show this text: they will open it as a link, WiFi network, message or call.",
    "url.scheme_added": "We added https:// at the start.",
    "url.reencoded": "We encoded the spaces and accented letters so every phone opens it.",
    "url.unparseable": "This can't be read as a link.",
    "url.dangerous_scheme":
      "A {scheme}: link can run code or open files on the phone. Don't open it.",
    "url.non_web_scheme": "A {scheme}: link opens an app, not a web page.",
    "url.insecure_http": "The link uses unencrypted http://. Use https:// if the site supports it.",
    "url.credentials":
      "The link has a user name before the domain. It is a common trick to disguise where it goes.",
    "url.backslash":
      "The link has a backslash (\\) before the path. Phones read it differently, so it may open another site: a trick to disguise where it goes.",
    "url.ip_host": "The link goes to an IP address instead of a named domain.",
    "url.local_host":
      "The link points to a local network address ({host}). It only opens on a phone connected to that same network.",
    "url.non_standard_port": "The link uses port {port}, which is not the usual one.",
    "url.idn_host":
      "The domain has letters outside the basic alphabet: {host}. Check that it is yours.",
    "url.mixed_script":
      "“{label}” mixes alphabets. Known domains are imitated this way: check it letter by letter.",
    "url.confusable_host":
      "“{label}” is written with letters from another alphabet that imitate “{looksLike}”.",
    "url.invisible_characters": "The link has characters you can't see.",
    "url.bidi_control": "The link has characters that reverse the text direction.",
    "url.long":
      "The link is {length} characters long. The QR code will be dense and need a larger print.",
    "url.shortener":
      "This is a shortened link: people won't see where it goes, and it stops working if the shortener removes it.",
    "url.suspicious_tld": ".{tld} domains are common in scams. Check that it is the right one.",
    "url.brand_lookalike": "The domain imitates {brand}, but it is not their official site.",
    "url.brand_unofficial_domain":
      "The link names {brand}, but it is not on their official domain.",
    "wifi.wep_insecure":
      "WEP no longer protects a network. Switch the router to WPA2 or WPA3 if you can.",
    "wifi.open_network":
      "The network has no password: anyone nearby can join and see what isn't encrypted.",
    "wifi.password_ignored": "The network is set as open, so the password is left out.",
    "wifi.password_hex_key":
      "The password is {digits} hexadecimal digits: phones will use it as a raw key.",
    "wifi.password_non_ascii":
      "The password has accents or special symbols. Some devices reject them.",
    "wifi.leading_trailing_space":
      "There are spaces at the start or end. Check that they really belong to the name or password.",
    "phone.no_country_code":
      "The number has no country code: it will only work inside the same country.",
    "phone.unusual_length": "The number has an unusual digit count for that country.",
    "phone.default_country_applied": "We added the code for {country}.",
    "phone.service_code":
      "It dials a service code with * or #, like the ones that forward your calls to another number. WhatsApp and bank accounts are stolen this way.",
    "phone.not_mobile":
      "This looks like a landline. WhatsApp only opens the chat if that number has an account.",
    "sms.multipart": "The message will be sent as {segments} SMS.",
    "geo.null_island":
      "The coordinates 0, 0 are in the middle of the ocean. Is the location missing?",
    "geo.pole_longitude_ignored": "Longitude means nothing at a pole, so we set it to 0.",
    "event.floating_time": "The time will be read in the time zone of the phone that scans it.",
    "event.no_end": "The event has no end time.",
    "event.past": "This event is already over. Check the date.",
  },
});

/** A few words for the verdict pill, for the warnings that ask for a second look. */
export const cautions = defineMessages<CautionCode>("caution", {
  es: {
    "url.local_host": "Enlace de red local",
    "url.brand_unofficial_domain": "No es el dominio oficial",
    "url.suspicious_tld": "Dominio común en estafas",
    "url.shortener": "Enlace acortado",
    "url.ip_host": "Enlace a una IP",
    "url.idn_host": "Letras inusuales en el dominio",
    "url.non_web_scheme": "Abre una app",
    "url.insecure_http": "Enlace sin cifrar",
    "text.invisible_character": "Carácter oculto",
    "text.bidi_mark": "Marca de dirección",
    "phone.no_country_code": "Sin código de país",
    "phone.unusual_length": "Número poco común",
    "wifi.wep_insecure": "Seguridad débil",
    "wifi.password_non_ascii": "Contraseña con símbolos",
    "wifi.leading_trailing_space": "Espacios de más",
    "geo.null_island": "Ubicación en 0, 0",
    "url.long": "Enlace largo",
    "text.interpreted_as_other_type": "No se mostrará como texto",
    "wifi.open_network": "Red sin contraseña",
    "phone.not_mobile": "Parece un fijo",
    "event.past": "Evento pasado",
  },
  en: {
    "url.local_host": "Local network link",
    "url.brand_unofficial_domain": "Not the official domain",
    "url.suspicious_tld": "Domain common in scams",
    "url.shortener": "Shortened link",
    "url.ip_host": "Link to an IP address",
    "url.idn_host": "Unusual letters in the domain",
    "url.non_web_scheme": "Opens an app",
    "url.insecure_http": "Unencrypted link",
    "text.invisible_character": "Hidden character",
    "text.bidi_mark": "Text direction mark",
    "phone.no_country_code": "No country code",
    "phone.unusual_length": "Unusual number",
    "wifi.wep_insecure": "Weak security",
    "wifi.password_non_ascii": "Password with symbols",
    "wifi.leading_trailing_space": "Extra spaces",
    "geo.null_island": "Location at 0, 0",
    "url.long": "Long link",
    "text.interpreted_as_other_type": "Won't show as text",
    "wifi.open_network": "Network without password",
    "phone.not_mobile": "Looks like a landline",
    "event.past": "Past event",
  },
});
