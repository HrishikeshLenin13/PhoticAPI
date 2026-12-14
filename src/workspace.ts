import type { Device } from "./types.js";
import { click, el, input, put, show } from "./ui.js";

type Action = { label: string; run: () => void; shortcut?: string };
const compact = matchMedia("(max-width: 1040px)");
const vertical = matchMedia("(max-width: 819px)");
const isWorkspace = () => document.body.classList.contains("working");

export function workspace() {
  const sheet = el("commandsDialog") as HTMLDialogElement;
  const menu = el("contextMenu");
  const platform = navigator.platform.includes("Mac") ? "⌘" : "Ctrl";
  const shortcut = el("quickSearch").querySelector("kbd");
  if (shortcut) shortcut.textContent = platform + " K";
  const studio = el("studio");
  el("toggleSide").setAttribute("aria-keyshortcuts", "Meta+\\ Control+\\");
  el("commandButton").setAttribute("aria-keyshortcuts", "Meta+k Control+k");
  el("toggleSide").title = "Toggle sidebar (" + platform + " \\)";
  const sidebar = el("sidebar");
  const tabs = Array.from(el("tabs").querySelectorAll<HTMLButtonElement>("[data-tab]"));
  for (const b of tabs) b.setAttribute("aria-label", b.title);
  let devices: Device[] = [];
  let current = "";
  let collapsed = false,
    showSide = false,
    inspector = true;
  const expanded = () => (compact.matches ? showSide : !collapsed);
  const sync = () => {
    const open = expanded();
    if (menu.matches(":popover-open")) menu.hidePopover();
    const overlay = compact.matches && open;
    for (const node of document.querySelectorAll<HTMLElement>(
      "#studio > .title, #studio > .panel, body > header",
    ))
      node.inert = overlay;
    studio.classList.toggle("railOnly", !open);
    studio.classList.toggle("sidebarOpen", compact.matches && open);
    studio.classList.toggle("hideInspector", !vertical.matches && !inspector);
    el("toggleSide").setAttribute("aria-expanded", String(open));
    el("toggleInspector").setAttribute("aria-expanded", String(vertical.matches || inspector));
    el("sideSplitter").hidden = compact.matches || !open;
    el("inspectSplitter").hidden = vertical.matches || !inspector;
  };
  const closeSide = () => {
    showSide = false;
    sync();
  };
  let finish = 0;
  function slide() {
    window.clearTimeout(finish);
    studio.classList.add("sliding");
    finish = window.setTimeout(() => studio.classList.remove("sliding"), 270);
  }
  function toggleSide() {
    slide();
    if (compact.matches) showSide = !showSide;
    else collapsed = !collapsed;
    sync();
    if (compact.matches && showSide) el("closeSide").focus();
  }
  click("toggleSide", toggleSide);
  click("closeSide", () => {
    closeSide();
    el("toggleSide").focus();
  });
  click("toggleInspector", () => {
    slide();
    inspector = !inspector;
    sync();
  });
  window.addEventListener("resize", () => {
    if (!compact.matches) showSide = false;
    sync();
  });
  document.addEventListener("pointerdown", (e) => {
    if (
      showSide &&
      !sidebar.contains(e.target as Node) &&
      !el("toggleSide").contains(e.target as Node) &&
      !sheet.open
    )
      closeSide();
  });
  function resizeGrip(
    id: string,
    variable: string,
    base: number,
    min: number,
    max: number,
    direction: 1 | -1,
  ) {
    const grip = el(id);
    let start = 0,
      initial = 0,
      size = base;
    function change(value: number) {
      size = Math.min(max, Math.max(min, Math.round(value)));
      document.body.style.setProperty(variable, size + "px");
      grip.setAttribute("aria-valuenow", String(size));
      grip.setAttribute("aria-valuetext", size + " pixels");
    }
    grip.setAttribute("aria-valuemin", String(min));
    grip.setAttribute("aria-valuemax", String(max));
    change(base);
    grip.onpointerdown = (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      grip.setPointerCapture(e.pointerId);
      start = e.clientX;
      initial = size;
      studio.classList.add("dragging");
    };
    grip.onpointermove = (e) => {
      if (grip.hasPointerCapture(e.pointerId)) change(initial + (e.clientX - start) * direction);
    };
    grip.onlostpointercapture = () => studio.classList.remove("dragging");
    grip.ondblclick = () => change(base);
    grip.onkeydown = (e) => {
      const step = (e.shiftKey ? 32 : 8) * direction;
      const value = (
        { ArrowLeft: size - step, ArrowRight: size + step, Home: min, End: max, Enter: base } as Record<
          string,
          number
        >
      )[e.key];
      if (value !== undefined) {
        e.preventDefault();
        change(value);
      }
    };
  }
  resizeGrip("sideSplitter", "--sideWidth", 218, 192, 300, 1);
  resizeGrip("inspectSplitter", "--inspectWidth", 344, 302, 432, -1);
  const showDevices = () => {
    const query = input("deviceSearch").value.trim().toLowerCase();
    const list = el("deviceList");
    list.replaceChildren();
    for (const d of devices) {
      if (![d.name, d.category].some((s) => s.toLowerCase().includes(query))) continue;
      const a = document.createElement("a");
      a.href = "#device/" + encodeURIComponent(d.id);
      a.textContent = d.name;
      a.title = d.name;
      if (current === d.id) a.setAttribute("aria-current", "page");
      list.append(a);
    }
    if (!list.childElementCount) put("deviceList", "No matching devices.");
  };
  function filter() {
    const q = input("profileSearch").value.trim().toLowerCase();
    const cards = el("cards").querySelectorAll<HTMLElement>(".item");
    let found = 0;
    for (const card of cards) {
      const text = card.firstElementChild?.textContent ?? "";
      card.hidden = !text.toLowerCase().includes(q);
      if (!card.hidden) found++;
    }
    show("filterProfiles", cards.length > 0);
    show("noDevices", cards.length > 0 && !found);
  }
  input("profileSearch").oninput = filter;
  input("deviceSearch").oninput = showDevices;
  function run(target: string) {
    if (menu.matches(":popover-open")) menu.hidePopover();
    closeSide();
    if (["events", "rules", "api", "field", "lab", "tutorial", "adaptive", "observe"].includes(target)) {
      tabs.find((b) => b.dataset.tab === target)?.click();
      return;
    }
    if (target === "add" || target === "settings") {
      if (el("observe").hidden) tabs[0].click();
      if (target === "add") {
        inspector = true;
        sync();
      }
      if (target === "settings" && !el("options").hidden) {
        el("settings").focus();
        return;
      }
    }
    el(target).click();
    if (target === "settings") el("settings").focus();
    if (target === "add") input("regionName").focus();
  }
  for (const btn of menu.querySelectorAll<HTMLButtonElement>("[data-jump]"))
    btn.onclick = () => run(btn.dataset.jump!);
  function place(x: number, y: number) {
    menu.style.left = Math.max(8, Math.min(x, innerWidth - menu.offsetWidth - 10)) + "px";
    menu.style.top = Math.max(8, Math.min(y, innerHeight - menu.offsetHeight - 10)) + "px";
  }
  let at: { x: number; y: number } | null = null;
  menu.addEventListener("beforetoggle", (ev) => {
    if ((ev as ToggleEvent).newState === "open") {
      const pos = el("moreActions").getBoundingClientRect();
      const point = at;
      at = null;
      requestAnimationFrame(() => {
        if (menu.matches(":popover-open"))
          place(point?.x ?? pos.right - menu.offsetWidth, point?.y ?? pos.bottom + 5);
      });
    }
  });
  el("stage").addEventListener("contextmenu", (e) => {
    if (!isWorkspace()) return;
    e.preventDefault();
    at = { x: e.clientX, y: e.clientY };
    if (menu.matches(":popover-open")) menu.hidePopover();
    menu.showPopover();
  });
  let matches: Action[] = [],
    active = 0;
  const command = input("commandSearch");
  const list = el("commandResults");
  function actions(): Action[] {
    return [
      ...tabs.map((b, i) => ({
        label: b.textContent!.trim(),
        shortcut: (platform === "⌘" ? "⌥ " : "Alt ") + (i + 1),
        run: () => run(b.dataset.tab!),
      })),
      {
        label: "All devices",
        run: () => {
          location.hash = "devices";
        },
      },
      { label: "Toggle sidebar", shortcut: platform + " \\", run: toggleSide },
      { label: "Capture settings", run: () => run("settings") },
      { label: "Add region", run: () => run("add") },
      { label: el("monitor").textContent!, run: () => run("monitor") },
      { label: "Export profile", run: () => run("profile") },
      ...devices
        .filter((d) => d.id !== current)
        .map((d) => ({
          label: "Open " + d.name,
          run: () => {
            location.hash = "device/" + d.id;
          },
        })),
    ];
  }
  function select(index: number) {
    if (!matches.length) return;
    active = (index + matches.length) % matches.length;
    Array.from(list.children).forEach((node, i) => {
      node.classList.toggle("highlight", i === active);
    });
    const button = list.children[active];
    button?.scrollIntoView({ block: "nearest" });
  }
  function execute(index: number) {
    const action = matches[index];
    if (!action) return;
    sheet.close();
    action.run();
  }
  function search() {
    list.replaceChildren();
    const q = command.value.trim().toLowerCase();
    matches = actions().filter((a) => a.label.toLowerCase().includes(q));
    matches.forEach((action, i) => {
      const btn = document.createElement("button");
      btn.textContent = action.label;
      if (action.shortcut) {
        const k = document.createElement("kbd");
        k.textContent = action.shortcut;
        btn.append(k);
      }
      btn.onclick = () => execute(i);
      btn.onfocus = () => select(i);
      list.append(btn);
    });
    if (!matches.length) put("commandResults", "No matching commands.");
    select(0);
  }
  function open() {
    if (!isWorkspace()) return;
    if (sheet.open) {
      sheet.close();
      return;
    }
    if (menu.matches(":popover-open")) menu.hidePopover();
    closeSide();
    command.value = "";
    sheet.showModal();
    search();
    command.focus();
  }
  click("quickSearch", open);
  click("commandButton", open);
  click("closeCommands", () => sheet.close());
  command.oninput = search;
  sheet.addEventListener("click", (e) => {
    if (e.target !== sheet) return;
    const r = sheet.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      sheet.close();
  });
  sheet.onkeydown = (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      command.focus();
      select(active + (e.key === "ArrowDown" ? 1 : -1));
    } else if (e.target === command && e.key === "Enter" && !e.isComposing) {
      e.preventDefault();
      execute(active);
    }
  };
  document.addEventListener("keydown", (e) => {
    if (!isWorkspace() || e.defaultPrevented || e.repeat || e.isComposing) return;
    const modified = e.metaKey || e.ctrlKey;
    if (modified && e.key.toLowerCase() === "k") {
      e.preventDefault();
      open();
      return;
    }
    if (sheet.open) return;
    if (showSide && e.key === "Tab") {
      const options = Array.from(sidebar.querySelectorAll<HTMLElement>("button,input,summary,a")).filter(
        (n) => n.offsetWidth,
      );
      const edge = e.shiftKey ? options[0] : options.at(-1);
      if (document.activeElement === edge) {
        e.preventDefault();
        (e.shiftKey ? options.at(-1) : options[0])?.focus();
      }
    }
    if (e.key === "Escape" && showSide) {
      closeSide();
      el("toggleSide").focus();
      return;
    }
    if ((e.target as Element).closest("input, select, textarea, [contenteditable]")) return;
    if (modified && e.key === "\\") {
      e.preventDefault();
      toggleSide();
    }
    if (e.altKey && !modified && /^Digit[1-8]$/.test(e.code)) {
      e.preventDefault();
      tabs[Number(e.code.slice(5)) - 1].click();
    }
  });
  return {
    update(entries: Device[], id: string) {
      devices = entries;
      current = id;
      showDevices();
      filter();
    },
    enter() {
      if (sheet.open) sheet.close();
      if (menu.matches(":popover-open")) menu.hidePopover();
      input("deviceSearch").value = "";
      input("profileSearch").value = "";
      closeSide();
    },
    tab(id: string) {
      closeSide();
      show("toggleInspector", id === "observe");
      if (isWorkspace()) {
        window.scrollTo({ top: 0, behavior: "instant" });
        const b = tabs.find((t) => t.dataset.tab === id);
        if (compact.matches && b)
          requestAnimationFrame(() => {
            el("tabs").scrollLeft = b.offsetLeft - 8;
          });
      }
    },
  };
}
