import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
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
import FavoritesPage from './areas/customer/FavoritesPage.jsx';
import InvoicePage from './areas/customer/InvoicePage.jsx';
import NotificationsPage from './areas/NotificationsPage.jsx';
import RestaurantHome from './areas/restaurant/RestaurantHome.jsx';
import RestaurantReviews from './areas/restaurant/RestaurantReviews.jsx';
import AdminLayout from './areas/admin/AdminLayout.jsx';
import LoginPage from './pages/LoginPage.jsx';
import DemoPage from './pages/DemoPage.jsx';
import PartnerLanding from './pages/PartnerLanding.jsx';
import WhereToPage from './pages/WhereToPage.jsx';
import PartnerShell from './areas/restaurant/PartnerShell.jsx';
import RideLanding from './pages/RideLanding.jsx';
import RiderShell from './areas/rider/RiderShell.jsx';
import LegalPage from './areas/legal/LegalPage.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import NotFound from './components/NotFound.jsx';

const LocationPicker = lazy(() => import('./areas/customer/LocationPicker.jsx'));
const RiderHome = lazy(() => import('./areas/rider/RiderHome.jsx'));

// Admin screens are lazy-loaded: customers on a phone never download them.
const AdminDashboard = lazy(() => import('./areas/admin/AdminDashboard.jsx'));
const AdminOrders = lazy(() => import('./areas/admin/AdminOrders.jsx'));
const AdminOrderDetail = lazy(() => import('./areas/admin/AdminOrderDetail.jsx'));
const AdminHome = lazy(() => import('./areas/admin/AdminHome.jsx'));
const AdminRiders = lazy(() => import('./areas/admin/AdminRiders.jsx'));
const AdminCustomers = lazy(() => import('./areas/admin/AdminCustomers.jsx'));
const AdminCoupons = lazy(() => import('./areas/admin/AdminCoupons.jsx'));
const AdminBanners = lazy(() => import('./areas/admin/AdminBanners.jsx'));
const AdminPayouts = lazy(() => import('./areas/admin/AdminPayouts.jsx'));
const AdminPayoutDetail = lazy(() => import('./areas/admin/AdminPayoutDetail.jsx'));
const AdminReports = lazy(() => import('./areas/admin/AdminReports.jsx'));
const AdminSettings = lazy(() => import('./areas/admin/AdminSettings.jsx'));
const AdminAuditLogs = lazy(() => import('./areas/admin/AdminAuditLogs.jsx'));
const AdminTeam = lazy(() => import('./areas/admin/AdminTeam.jsx'));
const AdminReviews = lazy(() => import('./areas/admin/AdminReviews.jsx'));
const RestaurantReview = lazy(() => import('./areas/admin/RestaurantReview.jsx'));
const RiderReview = lazy(() => import('./areas/admin/RiderReview.jsx'));

function PageFallback() {
  return <div className="p-8 text-center text-gray-400">Loading...</div>;
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/demo" element={<DemoPage />} />
      <Route path="/partner" element={<PartnerLanding />} />
      <Route
        path="/where"
        element={
          <ProtectedRoute area="profile">
            <WhereToPage />
          </ProtectedRoute>
        }
      />
      <Route path="/ride" element={<RideLanding />} />
      <Route
        path="/partner/register"
        element={
          <ProtectedRoute area="restaurant">
            <PartnerShell>
              <RestaurantHome />
            </PartnerShell>
          </ProtectedRoute>
        }
      />

      {/* Public legal and information pages (linked from the footer and profile). */}
      <Route path="/legal/privacy" element={<LegalPage kind="privacy" />} />
      <Route path="/legal/terms" element={<LegalPage kind="terms" />} />
      <Route path="/legal/refunds" element={<LegalPage kind="refunds" />} />
      <Route path="/contact" element={<LegalPage kind="contact" />} />
      <Route path="/how-it-works" element={<LegalPage kind="how" />} />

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
        path="/orders/:orderId/invoice"
        element={
          <ProtectedRoute area="customer">
            <InvoicePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/notifications"
        element={
          <ProtectedRoute area="customer">
            <NotificationsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/profile"
        element={
          <ProtectedRoute area="profile">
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
        path="/favorites"
        element={
          <ProtectedRoute area="customer">
            <FavoritesPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/restaurant/reviews"
        element={
          <ProtectedRoute area="restaurant">
            <PartnerShell>
              <RestaurantReviews />
            </PartnerShell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/restaurant/notifications"
        element={
          <ProtectedRoute area="restaurant">
            <PartnerShell>
              <NotificationsPage />
            </PartnerShell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/restaurant/register"
        element={
          <ProtectedRoute area="restaurant">
            <PartnerShell>
              <RestaurantHome />
            </PartnerShell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/restaurant/*"
        element={
          <ProtectedRoute area="restaurant">
            <PartnerShell>
              <RestaurantHome />
            </PartnerShell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/rider/notifications"
        element={
          <ProtectedRoute area="rider">
            <RiderShell>
              <NotificationsPage />
            </RiderShell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/ride/register"
        element={
          <ProtectedRoute area="rider">
            <RiderShell>
              <Suspense fallback={<PageFallback />}>
                <RiderHome />
              </Suspense>
            </RiderShell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/rider/register"
        element={
          <ProtectedRoute area="rider">
            <RiderShell>
              <Suspense fallback={<PageFallback />}>
                <RiderHome />
              </Suspense>
            </RiderShell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/rider/*"
        element={
          <ProtectedRoute area="rider">
            <RiderShell>
              <Suspense fallback={<PageFallback />}>
                <RiderHome />
              </Suspense>
            </RiderShell>
          </ProtectedRoute>
        }
      />

      {/* Admin area - one layout with a sidebar for every admin screen. */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute area="admin">
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<AdminDashboard />} />
        <Route path="orders" element={<AdminOrders />} />
        <Route path="orders/:orderId" element={<AdminOrderDetail />} />
        <Route path="restaurants" element={<AdminHome />} />
        <Route path="restaurants/:restaurantId" element={<RestaurantReview />} />
        <Route path="riders" element={<AdminRiders />} />
        <Route path="riders/:riderId" element={<RiderReview />} />
        <Route path="customers" element={<AdminCustomers />} />
        <Route path="coupons" element={<AdminCoupons />} />
        <Route path="banners" element={<AdminBanners />} />
        <Route path="payouts" element={<AdminPayouts />} />
        <Route path="payouts/:payoutId" element={<AdminPayoutDetail />} />
        <Route path="reports" element={<AdminReports />} />
        <Route path="reviews" element={<AdminReviews />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="settings" element={<AdminSettings />} />
        <Route path="audit-logs" element={<AdminAuditLogs />} />
        <Route path="team" element={<AdminTeam />} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
