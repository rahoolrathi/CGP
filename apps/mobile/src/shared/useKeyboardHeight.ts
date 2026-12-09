import { useEffect, useState } from 'react';
import { Keyboard } from 'react-native';

/**
 * Height of the on-screen keyboard (0 when hidden), tracked while `active`. Android draws
 * edge to edge, so the window is not resized for the keyboard: screens add this as space.
 */
export function useKeyboardHeight(active = true): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (!active) return;
    const show = Keyboard.addListener('keyboardDidShow', (e) => setHeight(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
      setHeight(0);
    };
  }, [active]);
  return height;
}
