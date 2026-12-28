import { BrowserRouter, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import ChatPage from './pages/ChatPage.jsx';
import SourcesPage from './pages/SourcesPage.jsx';
import UploadPage from './pages/UploadPage.jsx';
import { LanguageProvider } from './context/LanguageContext.jsx';

function App() {
  return (
    <BrowserRouter>
      <LanguageProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<ChatPage />} />
            <Route path="sources" element={<SourcesPage />} />
            <Route path="upload" element={<UploadPage />} />
          </Route>
        </Routes>
      </LanguageProvider>
    </BrowserRouter>
  );
}

export default App;