import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useAudioPlayer } from 'expo-audio';

const AudioContext = createContext(null);
export const useAudio = () => useContext(AudioContext);

export function AudioProvider({ children }) {
  const player = useAudioPlayer(require('../../assets/bgm.mp3'));
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        player.loop = true;
        player.volume = 0.35;
        if (typeof player.load === 'function') await player.load();
      } catch (e) {}
      if (mounted) setReady(true);
    })();
    return () => { mounted = false; };
  }, [player]);

  const play = useCallback(() => { try { player.play(); } catch (e) {} }, [player]);
  const pause = useCallback(() => { try { player.pause(); } catch (e) {} }, [player]);

  return (
    <AudioContext.Provider value={{ player, ready, play, pause }}>
      {children}
    </AudioContext.Provider>
  );
}