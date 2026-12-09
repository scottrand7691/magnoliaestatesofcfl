import { useEffect, useRef, useState } from "react";
import { markStoreChanged } from "@/data/store-sync";

const CAMERA_KEY = "magnolia-camera-office";
const PLANT_CAMERA_KEY = "magnolia-camera-plant";

type ExtraCamera = { id: string; name: string; link: string };
const EXTRA_CAMERAS_KEY = "magnolia-extra-cameras";

function readPlantCamera() {
  try {
    const direct = localStorage.getItem(PLANT_CAMERA_KEY) || "";
    if (direct) return direct;
    const plant = JSON.parse(localStorage.getItem("magnolia-treatment-plant") ?? "{}") as { cameraLink?: string };
    return plant.cameraLink || "";
  } catch {
    return "";
  }
}

function writePlantCamera(link: string) {
  try { localStorage.setItem(PLANT_CAMERA_KEY, link); } catch { /* the tile still shows the link */ }
  try {
    const plant = JSON.parse(localStorage.getItem("magnolia-treatment-plant") ?? "{}") as Record<string, unknown>;
    plant.cameraLink = link;
    localStorage.setItem("magnolia-treatment-plant", JSON.stringify(plant));
  } catch { /* the camera page still has the link */ }
  markStoreChanged();
}

function readExtraCameras(): ExtraCamera[] {
  try {
    const raw = JSON.parse(localStorage.getItem(EXTRA_CAMERAS_KEY) ?? "[]") as ExtraCamera[];
    return Array.isArray(raw) ? raw.filter((item) => item && typeof item.name === "string") : [];
  } catch {
    return [];
  }
}

export function CameraBoard() {
  const [plantLink, setPlantLink] = useState(readPlantCamera);
  const [officeLink, setOfficeLink] = useState(() => {
    try { return localStorage.getItem(CAMERA_KEY) || ""; } catch { return ""; }
  });
  const [extras, setExtras] = useState<ExtraCamera[]>(readExtraCameras);
  const [open, setOpen] = useState<{ title: string; link: string } | null>(null);
  const camerasReady = useRef(false);
  useEffect(() => {
    try { localStorage.setItem(EXTRA_CAMERAS_KEY, JSON.stringify(extras)); } catch { /* the list stays on screen */ }
    if (!camerasReady.current) {
      camerasReady.current = true;
      return;
    }
    markStoreChanged();
  }, [extras]);
  function askLink(current: string) {
    const next = window.prompt("Paste the camera link", current);
    if (next === null) return null;
    return next.trim();
  }
  function openCamera(title: string, link: string, setLink: (value: string) => void) {
    if (!link) {
      const next = askLink("");
      if (next === null) return;
      setLink(next);
      if (next) setOpen({ title, link: next });
      return;
    }
    setOpen({ title, link });
  }
  return (
    <div className="plant-board">
      <header className="home-head">
        <div>
          <p className="eyebrow">CAMERAS</p>
          <h2>Live</h2>
        </div>
      </header>
      <div className="plant-tiles">
        <section className="plant-tile">
          <h3>Treatment plant</h3>
          <button type="button" className="plant-cam" onClick={() => openCamera("Treatment plant", plantLink, (link) => { setPlantLink(link); writePlantCamera(link); })}>
            {plantLink ? <iframe title="Treatment plant camera" src={plantLink} /> : <span>Add a camera link</span>}
          </button>
          <button type="button" className="business-secondary" onClick={() => { const next = askLink(plantLink); if (next === null) return; setPlantLink(next); writePlantCamera(next); }}>Change link</button>
        </section>
        <section className="plant-tile">
          <h3>Office</h3>
          <button type="button" className="plant-cam" onClick={() => openCamera("Office", officeLink, (link) => { setOfficeLink(link); try { localStorage.setItem(CAMERA_KEY, link); } catch { /* the tile still shows the link */ } markStoreChanged(); })}>
            {officeLink ? <iframe title="Office camera" src={officeLink} /> : <span>Add a camera link</span>}
          </button>
          <button type="button" className="business-secondary" onClick={() => { const next = askLink(officeLink); if (next === null) return; setOfficeLink(next); try { localStorage.setItem(CAMERA_KEY, next); } catch { /* the tile still shows the link */ } markStoreChanged(); }}>Change link</button>
        </section>
        {extras.map((camera) => (
          <section className="plant-tile" key={camera.id}>
            <h3>{camera.name}</h3>
            <button type="button" className="plant-cam" onClick={() => openCamera(camera.name, camera.link, (link) => setExtras((current) => current.map((item) => item.id === camera.id ? { ...item, link } : item)))}>
              {camera.link ? <iframe title={camera.name} src={camera.link} /> : <span>Add a camera link</span>}
            </button>
            <div className="plant-row">
              <button type="button" className="business-secondary" onClick={() => { const next = askLink(camera.link); if (next === null) return; setExtras((current) => current.map((item) => item.id === camera.id ? { ...item, link: next } : item)); }}>Change link</button>
              <button type="button" className="business-delete" onClick={() => setExtras((current) => current.filter((item) => item.id !== camera.id))}>Remove</button>
            </div>
          </section>
        ))}
        <button
          type="button"
          className="plant-tile plant-span camera-add"
          onClick={() => {
            const name = window.prompt("Camera name");
            if (!name?.trim()) return;
            const link = window.prompt("Paste the camera link") ?? "";
            setExtras((current) => [...current, { id: crypto.randomUUID(), name: name.trim(), link: link.trim() }]);
          }}
        >
          <h3>Add camera</h3>
          <span>+</span>
        </button>
      </div>
      {open?.link ? (
        <div className="plant-cam-large" role="dialog" aria-label={open.title}>
          <button type="button" onClick={() => setOpen(null)}>Close</button>
          <iframe title={open.title} src={open.link} />
        </div>
      ) : null}
    </div>
  );
}
