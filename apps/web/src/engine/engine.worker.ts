import { LOGO_DEFAULTS, logoBudget, maxLogoRatio, toSvg } from "@quiet-render/render";
import { compose } from "./compose";
import type { QrRequest, QrResult } from "./protocol";
import { serveWorker } from "./rpc";
import { svgIdPrefixer } from "./svgIds";

serveWorker<QrRequest, QrResult>(async (request, { signal }) => {
  const composed = await compose(request);
  if (!composed.ok) return composed;
  signal.throwIfAborted();
  const { qr, ir } = composed;
  const { design, logo, size } = request;
  const geometry = design.logo ?? LOGO_DEFAULTS;
  return {
    ok: true,
    svg: toSvg(ir, {
      idPrefix: svgIdPrefixer(design, logo)(request.text),
      ...(size !== undefined && { size }),
      ...(design.logo && logo && { logos: { [design.logo.assetId]: logo.uri } }),
    }),
    info: {
      version: qr.version,
      modules: qr.size,
      ecl: qr.ecl,
      mask: qr.mask,
      aspect: ir.viewBox.width / ir.viewBox.height,
      widthModules: ir.viewBox.width,
      symbolModules: qr.size + 2 * design.quietZone,
      logoRoom: {
        maxRatio: maxLogoRatio(qr, geometry),
        alignmentCovered: design.logo ? logoBudget(qr, design.logo).alignmentCovered : false,
      },
    },
  };
});
