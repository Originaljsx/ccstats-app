/** Offers a new version once it's downloaded. Asks before installing. */
import { useEffect, useState } from 'react';
import { api } from '../api';
import { t } from '../lang';
import FloatingWindow from './FloatingWindow';
import { ImButton } from './imgui';

const HOUR_MS = 3_600_000;

const useUpdate = () => {
  const [version, setVersion] = useState<string>();
  useEffect(() => {
    const check = () =>
      void api
        .findUpdate()
        .then((found) => setVersion((known) => found ?? known))
        .catch((error: unknown) => console.warn('No update check:', error));
    check();
    const timer = setInterval(check, HOUR_MS);
    return () => clearInterval(timer);
  }, []);
  return version;
};

const Update = () => {
  const version = useUpdate();
  const [later, setLater] = useState<string>();
  const [isInstalling, setIsInstalling] = useState(false);
  if (!version || later === version) return null;
  const install = () => {
    setIsInstalling(true);
    api.installUpdate().catch((error: unknown) => {
      console.warn('Not updated:', error);
      setIsInstalling(false);
    });
  };
  return (
    <FloatingWindow
      title={t('Update Available')}
      size={{ width: 380, height: 130 }}
      minSize={{ width: 300, height: 120 }}
      layer={30}
      isOnTop
      onFocus={() => undefined}
      onClose={() => setLater(version)}
      onResize={() => undefined}
    >
      <div className="flex flex-col gap-3">
        <div>{t('Version {0} is ready to install.', version)}</div>
        <div className="flex gap-2">
          <ImButton disabled={isInstalling} onClick={install}>
            Install Now
          </ImButton>
          <ImButton onClick={() => setLater(version)}>Remind Me Later</ImButton>
        </div>
      </div>
    </FloatingWindow>
  );
};

export default Update;
