import { Route, Routes } from 'react-router-dom';
import CustomerHome from './areas/customer/CustomerHome.jsx';
import RestaurantHome from './areas/restaurant/RestaurantHome.jsx';
import RiderHome from './areas/rider/RiderHome.jsx';
import AdminHome from './areas/admin/AdminHome.jsx';
import NotFound from './components/NotFound.jsx';

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<CustomerHome />} />
      <Route path="/restaurant/*" element={<RestaurantHome />} />
      <Route path="/rider/*" element={<RiderHome />} />
      <Route path="/admin/*" element={<AdminHome />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
