import { type WifiSecurity, wifi } from "@quiet-render/payloads";
import { content } from "../../messages/content";
import { compileWith, defineContent } from "../spec";

const SECURITY: readonly WifiSecurity[] = ["WPA", "WEP", "nopass"];

export default defineContent({
  type: "wifi",
  label: content.keys.typeWifi,
  empty: { ssid: "", security: "WPA", password: "", hidden: false },
  filePrefix: "wifi",
  name: (draft) => draft.ssid,
  fields: [
    { key: "ssid", kind: "text", label: content.keys.wifiSsid, autoComplete: "off" },
    {
      key: "security",
      kind: "select",
      label: content.keys.wifiSecurity,
      options: [
        { value: "WPA", label: content.keys.wifiWpa },
        { value: "WEP", label: content.keys.wifiWep },
        { value: "nopass", label: content.keys.wifiOpen },
      ],
    },
    {
      key: "password",
      kind: "password",
      label: content.keys.wifiPassword,
      hint: content.keys.wifiPasswordHint,
      autoComplete: "off",
      when: (draft) => draft.security !== "nopass",
    },
    {
      key: "hidden",
      kind: "switch",
      label: content.keys.wifiHidden,
      hint: content.keys.wifiHiddenHint,
    },
  ],
  compile: (draft) =>
    compileWith(wifi, {
      ssid: draft.ssid,
      security: SECURITY.find((value) => value === draft.security) ?? "WPA",
      ...(draft.security !== "nopass" && { password: draft.password }),
      hidden: draft.hidden,
    }),
});
