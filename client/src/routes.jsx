import { Route, Routes } from 'react-router-dom';
import CustomerHome from './areas/customer/CustomerHome.jsx';
import ProfilePage from './areas/customer/ProfilePage.jsx';
import AddressesPage from './areas/customer/AddressesPage.jsx';
import RestaurantHome from './areas/restaurant/RestaurantHome.jsx';
import RiderHome from './areas/rider/RiderHome.jsx';
import AdminHome from './areas/admin/AdminHome.jsx';
import RestaurantReview from './areas/admin/RestaurantReview.jsx';
import LoginPage from './pages/LoginPage.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import NotFound from './components/NotFound.jsx';

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route
        path="/"
        element={
          <ProtectedRoute area="customer">
            <CustomerHome />
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile"
        element={
          <ProtectedRoute area="customer">
            <ProfilePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/addresses"
        element={
          <ProtectedRoute area="customer">
            <AddressesPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/restaurant/*"
        element={
          <ProtectedRoute area="restaurant">
            <RestaurantHome />
          </ProtectedRoute>
        }
      />
      <Route
        path="/rider/*"
        element={
          <ProtectedRoute area="rider">
            <RiderHome />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin"
        element={
          <ProtectedRoute area="admin">
            <AdminHome />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/restaurants/:restaurantId"
        element={
          <ProtectedRoute area="admin">
            <RestaurantReview />
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
