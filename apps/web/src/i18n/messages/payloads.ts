import type { IssueCode, WarningCode } from "@quiet-render/payloads";
import { defineMessages } from "../define";

export const issues = defineMessages<IssueCode>("issue", {
  es: {
    required: "Completa este campo.",
    too_long: "Es demasiado largo: el máximo es {max} {unit}.",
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
    "wifi.wep_key_length": "Una clave WEP tiene 5, 13, 16 o 29 caracteres.",
    "phone.invalid_characters": "Usa solo números, espacios y el signo +.",
    "phone.invalid_length": "El número tiene muy pocos o demasiados dígitos.",
    "phone.country_code_required": "Agrega el código de país, por ejemplo +51.",
    "phone.unknown_country":
      "No tenemos el formato de ese país. Escribe el número con su código, por ejemplo +51.",
    "email.invalid_address": "Revisa el correo: debe verse como nombre@ejemplo.com.",
    "event.invalid_date": "Esa fecha no existe.",
    "event.invalid_time": "Esa hora no existe.",
    "event.end_before_start": "El evento termina antes de empezar.",
    "vcard.name_required": "Escribe un nombre o una organización.",
    payment_payload_refused:
      "Esto es un código de pago. Quiet Render no genera QR de pago: pídeselo a tu banco o billetera.",
  },
  en: {
    required: "Fill in this field.",
    too_long: "Too long: the limit is {max} {unit}.",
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
    "wifi.wep_key_length": "A WEP key is 5, 13, 16 or 29 characters long.",
    "phone.invalid_characters": "Use only digits, spaces and the + sign.",
    "phone.invalid_length": "The number has too few or too many digits.",
    "phone.country_code_required": "Add the country code, for example +51.",
    "phone.unknown_country":
      "We don't have that country's format. Type the number with its code, for example +51.",
    "email.invalid_address": "Check the address: it should look like name@example.com.",
    "event.invalid_date": "That date doesn't exist.",
    "event.invalid_time": "That time doesn't exist.",
    "event.end_before_start": "The event ends before it starts.",
    "vcard.name_required": "Enter a name or an organization.",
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
      "El teléfono no mostrará este texto: lo abrirá como enlace, WiFi o llamada.",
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
    "url.ip_host": "El enlace va a una dirección IP y no a un dominio con nombre.",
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
    "wifi.open_network": "La red no tiene contraseña.",
    "wifi.password_ignored":
      "La red está marcada como abierta, así que la contraseña no se incluye.",
    "wifi.ssid_hex_like":
      "El nombre de la red parece un número hexadecimal. Algunos lectores antiguos lo leerán mal.",
    "wifi.password_hex_key":
      "La contraseña son 64 dígitos hexadecimales: los teléfonos la usarán como clave directa.",
    "wifi.password_non_ascii":
      "La contraseña tiene tildes, eñes o símbolos especiales. Algunos equipos la rechazan.",
    "wifi.leading_trailing_space":
      "Hay espacios al inicio o al final. Revisa que de verdad sean parte del nombre o la contraseña.",
    "phone.no_country_code":
      "El número no tiene código de país: solo funcionará dentro del mismo país.",
    "phone.unusual_length": "El número tiene una cantidad de dígitos poco común para ese país.",
    "phone.default_country_applied": "Agregamos el código de país de {country}.",
    "sms.multipart": "El mensaje se enviará en {segments} SMS.",
    "geo.null_island": "Las coordenadas 0, 0 están en medio del océano. ¿Falta poner la ubicación?",
    "geo.pole_longitude_ignored": "En un polo la longitud no cuenta, así que la dejamos en 0.",
    "event.floating_time": "La hora se leerá en la zona horaria del teléfono que escanee.",
    "event.no_end": "El evento no tiene hora de fin.",
  },
  en: {
    "text.invisible_character":
      "There is a character you can't see ({codePoint}). Delete it unless you added it on purpose.",
    "text.bidi_mark":
      "There is a text direction mark ({codePoint}). Delete it unless you write in Arabic or Hebrew.",
    "text.interpreted_as_other_type":
      "Phones won't show this text: they will open it as a link, WiFi network or call.",
    "url.scheme_added": "We added https:// at the start.",
    "url.reencoded": "We encoded the spaces and accented letters so every phone opens it.",
    "url.unparseable": "This can't be read as a link.",
    "url.dangerous_scheme":
      "A {scheme}: link can run code or open files on the phone. Don't open it.",
    "url.non_web_scheme": "A {scheme}: link opens an app, not a web page.",
    "url.insecure_http": "The link uses unencrypted http://. Use https:// if the site supports it.",
    "url.credentials":
      "The link has a user name before the domain. It is a common trick to disguise where it goes.",
    "url.ip_host": "The link goes to an IP address instead of a named domain.",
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
    "wifi.open_network": "The network has no password.",
    "wifi.password_ignored": "The network is set as open, so the password is left out.",
    "wifi.ssid_hex_like":
      "The network name looks like a hexadecimal number. Some old scanners will misread it.",
    "wifi.password_hex_key":
      "The password is 64 hexadecimal digits: phones will use it as a raw key.",
    "wifi.password_non_ascii":
      "The password has accents or special symbols. Some devices reject them.",
    "wifi.leading_trailing_space":
      "There are spaces at the start or end. Check that they really belong to the name or password.",
    "phone.no_country_code":
      "The number has no country code: it will only work inside the same country.",
    "phone.unusual_length": "The number has an unusual digit count for that country.",
    "phone.default_country_applied": "We added the country code for {country}.",
    "sms.multipart": "The message will be sent as {segments} SMS.",
    "geo.null_island":
      "The coordinates 0, 0 are in the middle of the ocean. Is the location missing?",
    "geo.pole_longitude_ignored": "Longitude means nothing at a pole, so we set it to 0.",
    "event.floating_time": "The time will be read in the time zone of the phone that scans it.",
    "event.no_end": "The event has no end time.",
  },
});
