import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './features/auth/AuthProvider';
import { RequireAuth } from './features/auth/RequireAuth';
import { PrintPage } from './features/inventory/PrintPage';
import { HouseholdPage } from './features/inventory/pages/HouseholdPage';
import { HomePage } from './features/inventory/pages/HomePage';
import { InventoryPage } from './features/inventory/pages/InventoryPage';
import { ItemFormPage } from './features/inventory/pages/ItemFormPage';
import { PlacePage } from './features/inventory/pages/PlacePage';
import { StaplesPage } from './features/inventory/pages/StaplesPage';
import { RecipesPage } from './features/recipes/RecipesPage';
import { SavedRecipeFormPage } from './features/recipes/SavedRecipeFormPage';
import { SavedRecipesPage } from './features/recipes/SavedRecipesPage';
import { SettingsPage } from './features/settings/SettingsPage';
import { ShoppingPage } from './features/shopping/ShoppingPage';
import { Gallery } from './routes/Gallery';

export function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <AuthProvider>
        <Routes>
          {import.meta.env.DEV && <Route path="/dev/gallery" element={<Gallery />} />}
          <Route element={<RequireAuth><Outlet /></RequireAuth>}>
            <Route path="/" element={<HomePage />} />
            <Route path="/lager" element={<InventoryPage />} />
            <Route path="/lager/utskrift" element={<PrintPage />} />
            <Route path="/plats/:id" element={<PlacePage />} />
            <Route path="/vara/ny" element={<ItemFormPage />} />
            <Route path="/vara/:id" element={<ItemFormPage />} />
            <Route path="/grundvaror" element={<StaplesPage />} />
            <Route path="/hushall" element={<HouseholdPage />} />
            <Route path="/installningar" element={<SettingsPage />} />
            <Route path="/lista" element={<ShoppingPage />} />
            <Route path="/recept" element={<RecipesPage />} />
            <Route path="/recept/sparade" element={<SavedRecipesPage />} />
            <Route path="/recept/nytt" element={<SavedRecipeFormPage />} />
            <Route path="/recept/:id/redigera" element={<SavedRecipeFormPage />} />
          </Route>
          <Route path="*" element={<RequireAuth><Navigate to="/" replace /></RequireAuth>} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
