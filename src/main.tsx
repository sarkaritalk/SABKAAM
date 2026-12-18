import React from 'react'
import ReactDOM from 'react-dom/client'

const root = ReactDOM.createRoot(document.getElementById('root')!)

async function startApp() {
  const isRentalsPage = window.location.pathname.replace(/\/$/, '').endsWith('/rentals')

  if (isRentalsPage) {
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
