import { IS_ADMIN } from './api/client.js';
import UsersScreen from './components/Admin/UsersScreen.jsx';
import InviteScreen from './components/Auth/InviteScreen.jsx';
import LoginScreen from './components/Auth/LoginScreen.jsx';
import EditorScreen from './components/Editor/EditorScreen.jsx';
import LibraryScreen from './components/Library/LibraryScreen.jsx';
import Icon from './components/common/Icon.jsx';
import { useHashRoute } from './hooks/useHashRoute.js';
import { useSession } from './hooks/useSession.js';
import { useTheme } from './hooks/useTheme.js';

export default function App() {
  const route = useHashRoute();
  const { theme, toggleTheme } = useTheme();
  const { user, setUser, signOut, error, retry } = useSession();
  const themeProps = { theme, onToggleTheme: toggleTheme };

  if (!IS_ADMIN) {
    if (route.screen === 'invite') {
      return <InviteScreen key={route.token} token={route.token} onSignedIn={setUser} {...themeProps} />;
    }
    if (user === undefined) {
      return error ? (
        <div className="mx-auto mt-24 max-w-md px-6 text-center">
          <p className="text-sm text-danger">{error}</p>
          <button type="button" className="btn mt-4" onClick={retry}>
            <Icon name="retry" /> Try again
          </button>
        </div>
      ) : (
        <div className="min-h-full bg-app" aria-busy="true" />
      );
    }
    if (user === null) return <LoginScreen onSignedIn={setUser} {...themeProps} />;
  }

  if (IS_ADMIN && route.screen === 'users') return <UsersScreen {...themeProps} />;
  if (route.screen === 'editor') {
    return <EditorScreen key={route.id} drawingId={route.id} {...themeProps} />;
  }
  return <LibraryScreen account={IS_ADMIN ? null : user} onSignOut={signOut} {...themeProps} />;
}
