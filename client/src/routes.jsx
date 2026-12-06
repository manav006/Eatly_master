import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import CustomerHome from './areas/customer/CustomerHome.jsx';
import RestaurantsPage from './areas/customer/RestaurantsPage.jsx';
import RestaurantPage from './areas/customer/RestaurantPage.jsx';
import SearchPage from './areas/customer/SearchPage.jsx';
import CartPage from './areas/customer/CartPage.jsx';
import CheckoutPage from './areas/customer/CheckoutPage.jsx';
import OrdersPage from './areas/customer/OrdersPage.jsx';
import OrderPlacedPage from './areas/customer/OrderPlacedPage.jsx';
import OrderDetailPage from './areas/customer/OrderDetailPage.jsx';
import ProfilePage from './areas/customer/ProfilePage.jsx';
import AddressesPage from './areas/customer/AddressesPage.jsx';
import RestaurantHome from './areas/restaurant/RestaurantHome.jsx';
import RiderHome from './areas/rider/RiderHome.jsx';
import AdminHome from './areas/admin/AdminHome.jsx';
import AdminRiders from './areas/admin/AdminRiders.jsx';
import RiderReview from './areas/admin/RiderReview.jsx';
import RestaurantReview from './areas/admin/RestaurantReview.jsx';
import LoginPage from './pages/LoginPage.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import NotFound from './components/NotFound.jsx';

const LocationPicker = lazy(() => import('./areas/customer/LocationPicker.jsx'));

function PageFallback() {
  return <div className="p-8 text-center text-gray-400">Loading...</div>;
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      {/* Customer discovery is public - no login needed to browse. */}
      <Route path="/" element={<CustomerHome />} />
      <Route
        path="/location"
        element={
          <Suspense fallback={<PageFallback />}>
            <LocationPicker />
          </Suspense>
        }
      />
      <Route path="/search" element={<SearchPage />} />
      <Route path="/restaurants" element={<RestaurantsPage />} />
      <Route path="/restaurants/:restaurantId" element={<RestaurantPage />} />

      {/* Ordering needs a logged-in customer. */}
      <Route
        path="/cart"
        element={
          <ProtectedRoute area="customer">
            <CartPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/checkout"
        element={
          <ProtectedRoute area="customer">
            <CheckoutPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/orders"
        element={
          <ProtectedRoute area="customer">
            <OrdersPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/orders/placed/:orderId"
        element={
          <ProtectedRoute area="customer">
            <OrderPlacedPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/orders/:orderId"
        element={
          <ProtectedRoute area="customer">
            <OrderDetailPage />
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
      <Route
        path="/admin/riders"
        element={
          <ProtectedRoute area="admin">
            <AdminRiders />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/riders/:riderId"
        element={
          <ProtectedRoute area="admin">
            <RiderReview />
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
