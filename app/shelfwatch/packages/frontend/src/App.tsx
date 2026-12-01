//-----------------------------------------------------------------------
// ShelfWatch Baltics — weekly e-grocery shelf monitoring (Fabric App).
// Data: ShelfWatch semantic model (Direct Lake) via the `shelfwatch` connector.
//-----------------------------------------------------------------------

import { FilterProvider, useFilters } from './app/filters';
import { Shell } from './app/Shell';
import { AssortmentPage } from './pages/Assortment';
import { InsightsPage } from './pages/Insights';
import { LvLtPage } from './pages/LvLt';
import { OverviewPage } from './pages/Overview';
import { PricePage } from './pages/Price';
import { ProductPage } from './pages/Product';
import { PromotionsPage } from './pages/Promotions';

function Page() {
  const { page } = useFilters();
  switch (page) {
    case 'price':
      return <PricePage />;
    case 'promo':
      return <PromotionsPage />;
    case 'assort':
      return <AssortmentPage />;
    case 'lvlt':
      return <LvLtPage />;
    case 'product':
      return <ProductPage />;
    case 'insights':
      return <InsightsPage />;
    default:
      return <OverviewPage />;
  }
}

function App() {
  return (
    <FilterProvider>
      <Shell>
        <Page />
      </Shell>
    </FilterProvider>
  );
}

export default App;
