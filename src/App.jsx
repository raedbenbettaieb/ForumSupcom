import React, { useEffect, useState } from 'react';
import Sections from './components/Sections';
import TopCircularNavbar from './components/Navbar';
import Loading from './components/loading';
import CampusBackground from './components/campus/CampusBackground';
import CompassDial from './components/CompassDial';
import SectionStepper from './components/SectionStepper';
import useSectionNavigation from './components/useSectionNavigation';
import { viewOf } from './components/sections/sectionConfig';

// The loading screen stays until the 3D campus is ready: at least MIN_LOADER_MS so it
// doesn't flash, at most MAX_LOADER_MS so a slow device is never stuck on it.
const MIN_LOADER_MS = 1200;
const MAX_LOADER_MS = 8000;

function App() {
  const { section, goTo, setTravelling } = useSectionNavigation();
  const [sceneReady, setSceneReady] = useState(false);
  const [minShown, setMinShown] = useState(false);
  const [has3D, setHas3D] = useState(true);
  // Which section's camera view has been reached (null while the camera travels).
  const [arrivedKey, setArrivedKey] = useState(null);
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [sponsorIndex, setSponsorIndex] = useState(null);

  useEffect(() => {
    const min = setTimeout(() => setMinShown(true), MIN_LOADER_MS);
    const max = setTimeout(() => setSceneReady(true), MAX_LOADER_MS);
    return () => { clearTimeout(min); clearTimeout(max); };
  }, []);

  const loading = !(sceneReady && minShown);
  const key = viewOf(section); // the 3D view this section uses (tier pages share "sponsors")
  const shared = {
    arrived: !has3D || arrivedKey === key,
    has3D,
    gallery: { index: galleryIndex, setIndex: setGalleryIndex },
    sponsors: { selected: sponsorIndex, setSelected: setSponsorIndex },
  };

  return (
    <div className="h-[100dvh]">
      {/* 3D world: the holographic SUP'COM campus (loads behind the loading screen) */}
      <CampusBackground
        section={section}
        started={!loading}
        galleryIndex={galleryIndex}
        sponsorIndex={sponsorIndex}
        onReady={() => setSceneReady(true)}
        onArrive={(arrived) => {
          setArrivedKey(arrived);
          setTravelling(arrived === null);
        }}
        onNavigate={goTo}
        onNo3D={() => setHas3D(false)}
      />

      {loading ? (
        <Loading />
      ) : (
        <>
          <TopCircularNavbar currentSection={section} onNavigate={goTo} />
          <Sections currentSection={section} shared={shared} />
          <CompassDial currentSection={section} onNavigate={goTo} />
          <SectionStepper currentSection={section} onNavigate={goTo} />
        </>
      )}
    </div>
  );
}

export default App;
