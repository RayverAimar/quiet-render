import { type ReactNode, useState } from "react";
import { useT } from "../../i18n/locale";
import {
  Button,
  Chip,
  ChipGroup,
  ColorField,
  Dialog,
  EmptyState,
  ICON_NAMES,
  Icon,
  IconButton,
  Menu,
  Notice,
  NoticeList,
  Page,
  Pill,
  SegmentedControl,
  Select,
  Sheet,
  SidePanel,
  Slider,
  Switch,
  showToast,
  Tabs,
  TextArea,
  TextField,
  TileGroup,
  Tooltip,
} from "../../ui";
import messages from "./messages";
import "./kit.css";

const SHAPES = (
  [
    ["Square", 0],
    ["Rounded", 4],
    ["Circle", 10],
  ] as const
).map(([value, radius]) => ({
  value,
  label: value,
  visual: (
    <svg width={28} height={28} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <rect x={2} y={2} width={20} height={20} rx={radius} />
    </svg>
  ),
}));

const FORMATS = [
  { id: "SVG", label: "Download SVG", icon: "download" },
  { id: "PDF", label: "Download PDF", icon: "download" },
  { id: "copy", label: "Copy PNG", icon: "copy" },
] as const;

const TYPES = [
  "Link",
  "Text",
  "WiFi",
  "WhatsApp",
  "Contact",
  "Email",
  "SMS",
  "Location",
  "Event",
].map((label) => ({ value: label, label }));
const LEVELS = ["Auto", "L", "M", "Q", "H"].map((label) => ({ value: label, label }));
const TABS = ["Templates", "Colors", "Shapes", "Logo", "Frame", "Advanced"].map((label) => ({
  id: label,
  label,
}));
const SWATCHES = ["#000000", "#15161a", "#1a4fd6", "#1e7b4f", "#c4242a", "#92400e"];

function Specimen({ title, children }: { readonly title: string; readonly children: ReactNode }) {
  return (
    <section className="kit__specimen">
      <h2 className="kit__title">{title}</h2>
      <div className="kit__body">{children}</div>
    </section>
  );
}

export default function KitPage() {
  const t = useT();
  const [type, setType] = useState("Link");
  const [level, setLevel] = useState("Auto");
  const [tab, setTab] = useState("Templates");
  const [shape, setShape] = useState("Square");
  const [scale, setScale] = useState(0.9);
  const [color, setColor] = useState("#1a4fd6");
  const [text, setText] = useState("example.com/menu");
  const [on, setOn] = useState(true);
  const [pressed, setPressed] = useState(false);
  const [overlay, setOverlay] = useState<"dialog" | "sheet">();
  const close = () => setOverlay(undefined);

  return (
    <Page title={t(messages.keys.title)}>
      <div className="kit">
        <Specimen title="Button">
          <Button variant="primary" icon="download">
            Download PNG
          </Button>
          <Button>Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button size="sm">Small</Button>
          <Button variant="primary" disabled>
            Disabled
          </Button>
          <IconButton icon="refresh" label="Refresh" />
          <Tooltip label="A hint for pointer and keyboard" side="top">
            <Button variant="ghost" icon="info">
              Tooltip
            </Button>
          </Tooltip>
        </Specimen>
        <Specimen title="Chip and ChipGroup">
          <ChipGroup label="Content type" options={TYPES} value={type} onValueChange={setType} />
          <Chip pressed={pressed} onClick={() => setPressed(!pressed)} icon="sliders">
            Customize
          </Chip>
        </Specimen>
        <Specimen title="TileGroup and Menu">
          <TileGroup label="Logo shape" options={SHAPES} value={shape} onValueChange={setShape} />
          <Menu
            label="More formats"
            items={FORMATS}
            onSelect={(format) => showToast({ message: `Chose ${format}` })}
          />
        </Specimen>

        <Specimen title="SegmentedControl and Tabs">
          <SegmentedControl
            label="Error correction"
            options={LEVELS}
            value={level}
            onValueChange={setLevel}
          />
          <Tabs label="Style" tabs={TABS} value={tab} onValueChange={setTab}>
            {(active) => <p>{active}</p>}
          </Tabs>
        </Specimen>
        <Specimen title="Fields">
          <TextField
            label="Link"
            hint="https:// is added when missing."
            value={text}
            onValueChange={setText}
            mono
          />
          <TextField
            label="Password"
            error="The password must be 8 to 63 characters long."
            value="1234"
            onValueChange={() => undefined}
          />
          <TextArea label="Message" value={text} onValueChange={setText} rows={3} />
          <Select label="Security" options={LEVELS} value={level} onValueChange={setLevel} />
          <Slider
            label="Module scale"
            min={0.7}
            max={1}
            step={0.01}
            value={scale}
            onValueChange={setScale}
            format={(value) => `${Math.round(value * 100)} %`}
          />
          <ColorField
            label="Foreground"
            pickerLabel="Open the colour picker"
            value={color}
            onValueChange={setColor}
            swatches={{ label: "Suggested", colors: SWATCHES }}
          />
          <Switch
            label="Transparent background"
            hint="Judged as if printed on white."
            checked={on}
            onCheckedChange={setOn}
          />
        </Specimen>
        <Specimen title="Pill and Notice">
          <Pill tone="positive">Scans well</Pill>
          <Pill tone="caution">May fail in low light</Pill>
          <Pill tone="negative" onClick={() => setOverlay("dialog")}>
            Can't be read
          </Pill>
          <Pill tone="busy">Testing the scan…</Pill>
          <Pill tone="neutral">Not tested</Pill>
          <NoticeList>
            <li>
              <Notice tone="info">We added https:// at the start.</Notice>
            </li>
            <li>
              <Notice tone="caution">The link uses unencrypted http://.</Notice>
            </li>
            <li>
              <Notice tone="danger">The domain imitates a bank.</Notice>
            </li>
          </NoticeList>
        </Specimen>
        <Specimen title="Overlays">
          <Button onClick={() => setOverlay("dialog")}>Dialog</Button>
          <Button onClick={() => setOverlay("sheet")}>Sheet</Button>
          <Button onClick={() => showToast({ message: "Design link copied." })}>Toast</Button>
          <Button
            onClick={() =>
              showToast({
                message: "A new version is ready.",
                sticky: true,
                dismissLabel: "Later",
                action: { label: "Update", run: () => undefined },
              })
            }
          >
            Sticky toast
          </Button>
          <SidePanel title="SidePanel">
            <p>Stays beside the work on wide screens.</p>
          </SidePanel>
          <EmptyState title="EmptyState">
            <p>Keeps the frame of a section with nothing in it.</p>
          </EmptyState>
        </Specimen>
        <Specimen title="Icons">
          {ICON_NAMES.map((name) => (
            <span key={name} className="kit__icon">
              <Icon name={name} />
              <span>{name}</span>
            </span>
          ))}
        </Specimen>
      </div>
      <Dialog
        open={overlay === "dialog"}
        onClose={close}
        title="Why it can't be read"
        closeLabel="Close"
        actions={
          <>
            <Button variant="ghost" onClick={close}>
              Cancel
            </Button>
            <Button variant="primary" onClick={close}>
              Raise contrast
            </Button>
          </>
        }
      >
        <p>Contrast between the modules and the background is 2.1:1. It needs at least 3:1.</p>
      </Dialog>
      <Sheet open={overlay === "sheet"} onClose={close} title="Customize" closeLabel="Close">
        <Slider label="Quiet zone" min={0} max={16} value={4} onValueChange={() => undefined} />
      </Sheet>
    </Page>
  );
}
