import EditorScreen from './components/Editor/EditorScreen.jsx';
import LibraryScreen from './components/Library/LibraryScreen.jsx';
import { useHashRoute } from './hooks/useHashRoute.js';
import { useTheme } from './hooks/useTheme.js';

export default function App() {
  const route = useHashRoute();
  const { theme, toggleTheme } = useTheme();

  if (route.screen === 'editor') {
    return <EditorScreen key={route.id} drawingId={route.id} theme={theme} onToggleTheme={toggleTheme} />;
  }
  return <LibraryScreen theme={theme} onToggleTheme={toggleTheme} />;
}
