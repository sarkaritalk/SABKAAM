import React from 'react'
import ReactDOM from 'react-dom/client'

const root = ReactDOM.createRoot(document.getElementById('root')!)

async function startApp() {
  // RentSaathi has its own Cloudflare Worker hostname. On that hostname,
  // the root URL is the marketplace homepage; /rentals remains supported.
  // The SABKAAM Jobs hostname continues to load the existing Jobs app.
  const isRentSaathiHost = window.location.hostname.toLowerCase().includes('rentsaathi')
  const isRentalsPath = window.location.pathname.replace(/\/$/, '').endsWith('/rentals')
  const isRentSaathiPage = isRentSaathiHost || isRentalsPath

  if (isRentSaathiPage) {
    const { default: RentalMarketplace } = await import('./RentalMarketplace')
    document.title = 'RentSaathi — Buy, Sell & Rent Marketplace'
    root.render(
      <React.StrictMode>
        <RentalMarketplace />
      </React.StrictMode>,
    )
    return
  }

  await Promise.all([
    import('./styles.css'),
    import('./premium-theme.css'),
  ])
  const { default: App } = await import('./App')
  root.render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  )
}

void startApp()
