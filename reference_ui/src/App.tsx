import { useState, type ReactNode } from 'react'

type IconName =
  | 'arrow-down-left'
  | 'arrow-up-right'
  | 'bell'
  | 'card'
  | 'chart'
  | 'chevron'
  | 'home'
  | 'more'
  | 'plus'
  | 'search'
  | 'send'
  | 'wallet'

const paths: Record<IconName, ReactNode> = {
  'arrow-down-left': <path d="M17 7 7 17m0 0h8m-8 0V9" />,
  'arrow-up-right': <path d="M7 17 17 7m0 0H9m8 0v8" />,
  bell: <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />,
  card: (
    <>
      <rect x="3" y="5" width="18" height="14" />
      <path d="M3 10h18M7 15h3" />
    </>
  ),
  chart: <path d="M4 19V9m6 10V5m6 14v-7m4 7V3" />,
  chevron: <path d="m9 18 6-6-6-6" />,
  home: (
    <>
      <path d="m3 11 9-8 9 8" />
      <path d="M5 10v10h14V10M9 20v-6h6v6" />
    </>
  ),
  more: (
    <>
      <circle cx="5" cy="12" r="1" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
      <circle cx="19" cy="12" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-4-4" />
    </>
  ),
  send: <path d="m21 3-7.5 18-4-8-8-4L21 3Zm-8 10 8-10" />,
  wallet: (
    <>
      <path d="M4 6h15v14H4a2 2 0 0 1-2-2V6a3 3 0 0 1 3-3h13v3" />
      <path d="M15 11h6v5h-6a2.5 2.5 0 0 1 0-5Z" />
    </>
  ),
}

function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height={size}
      viewBox="0 0 24 24"
      width={size}
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.65"
    >
      {paths[name]}
    </svg>
  )
}

function BrandMark() {
  return (
    <svg aria-label="Vela" height="30" viewBox="0 0 30 30" width="30">
      <rect fill="#6259e8" height="30" width="30" />
      <path d="M7 8.5 15 22 23 8.5h-4.1L15 15.4l-3.9-6.9H7Z" fill="white" />
      <path d="M15 7.5 18 12h-6l3-4.5Z" fill="#bff2dd" />
    </svg>
  )
}

const transactions = [
  { mark: 'N', name: 'Notion Labs', meta: 'Software · Today', amount: '−$10.00', theme: 'dark' },
  { mark: 'S', name: 'Stripe payout', meta: 'Income · Today', amount: '+$2,840.00', theme: 'violet', income: true },
  { mark: 'H', name: 'Haven Apartments', meta: 'Housing · Yesterday', amount: '−$1,240.00', theme: 'sand' },
  { mark: 'M', name: 'Metro Market', meta: 'Groceries · Oct 18', amount: '−$64.28', theme: 'mint' },
]

const navItems: { name: string; icon: IconName }[] = [
  { name: 'Home', icon: 'home' },
  { name: 'Activity', icon: 'chart' },
  { name: 'Cards', icon: 'card' },
  { name: 'Accounts', icon: 'wallet' },
]

const activityItems = [
  ...transactions,
  { mark: 'F', name: 'Figma', meta: 'Software · Oct 17', amount: '−$15.00', theme: 'violet' },
  { mark: 'U', name: 'Uber', meta: 'Transport · Oct 16', amount: '−$28.40', theme: 'dark' },
]

export default function App() {
  const [activeNav, setActiveNav] = useState('Home')
  const [range, setRange] = useState<'1W' | '1M' | '3M'>('1M')
  const [toast, setToast] = useState('')
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [cardFrozen, setCardFrozen] = useState(false)
  const [notifications, setNotifications] = useState([
    { id: 1, title: 'Deposit received', detail: '$2,840.00 from Stripe', time: '4 min', read: false },
    { id: 2, title: 'Monthly report is ready', detail: 'Your October summary is available', time: '2 hr', read: false },
    { id: 3, title: 'Card purchase', detail: '$10.00 at Notion Labs', time: 'Yesterday', read: true },
  ])

  const notify = (message: string) => {
    setToast(message)
    window.setTimeout(() => setToast(''), 1800)
  }

  return (
    <main className="min-h-screen bg-[#e9ebe8] text-[#151716] selection:bg-[#cbc8ff]">
      <div className="relative mx-auto min-h-screen w-full max-w-[430px] overflow-hidden bg-[#f7f8f6] shadow-[0_24px_80px_rgba(18,20,19,0.13)]">
        <header className="flex h-[76px] items-center justify-between border-b border-[#e3e5e1] px-5">
          <button className="flex items-center gap-2.5" onClick={() => notify('Welcome to Vela')}>
            <BrandMark />
            <span className="text-[17px] font-bold tracking-[-0.04em]">vela</span>
          </button>
          <div className="flex items-center gap-1">
            <button
              aria-label="Search"
              className="grid size-10 place-items-center text-[#626662] transition-colors hover:bg-white hover:text-[#151716]"
              onClick={() => notify('Search selected')}
            >
              <Icon name="search" size={18} />
            </button>
            <button
              aria-label="Notifications"
              aria-expanded={notificationsOpen}
              className={`relative grid size-10 place-items-center transition-colors hover:bg-white hover:text-[#151716] ${
                notificationsOpen ? 'bg-white text-[#6259e8]' : 'text-[#626662]'
              }`}
              onClick={() => setNotificationsOpen((open) => !open)}
            >
              <Icon name="bell" size={18} />
              {notifications.some((item) => !item.read) && (
                <span className="absolute right-[10px] top-[9px] size-[5px] bg-[#6259e8]" />
              )}
            </button>
            <button
              aria-label="Open profile"
              className="ml-1 grid size-8 place-items-center bg-[#181a19] text-[10px] font-semibold text-white"
              onClick={() => notify('Profile selected')}
            >
              AR
            </button>
          </div>
        </header>

        {activeNav === 'Home' && (
          <>
        <section className="px-5 pb-6 pt-7">
          <div className="flex items-center justify-between">
            <div>
              <p className="eyebrow">Net worth</p>
              <p className="mt-1 text-[11px] text-[#888c87]">Across all accounts</p>
            </div>
            <button
              className="flex items-center gap-1 text-[11px] font-semibold text-[#6259e8]"
              onClick={() => notify('Account details selected')}
            >
              Details <Icon name="chevron" size={13} />
            </button>
          </div>

          <div className="mt-4 flex items-end justify-between">
            <h1 className="number-display text-[42px] font-semibold leading-none tracking-[-0.055em]">$32,190.84</h1>
            <span className="mb-0.5 flex items-center gap-0.5 bg-[#dff5eb] px-2 py-1 text-[10px] font-semibold text-[#176344]">
              <Icon name="arrow-up-right" size={11} /> 4.8%
            </span>
          </div>

          <div className="mt-7 grid grid-cols-[1fr_1fr_48px] gap-2">
            <button
              className="flex h-12 items-center justify-center gap-2 bg-[#151716] text-[11px] font-semibold text-white transition-colors hover:bg-[#2b2e2c]"
              onClick={() => notify('Transfer selected')}
            >
              <Icon name="send" size={15} /> Transfer
            </button>
            <button
              className="flex h-12 items-center justify-center gap-2 border border-[#d8dad6] bg-white text-[11px] font-semibold transition-colors hover:border-[#b9bbb8]"
              onClick={() => notify('Add money selected')}
            >
              <Icon name="plus" size={15} /> Add money
            </button>
            <button
              aria-label="More actions"
              className="grid h-12 place-items-center border border-[#d8dad6] bg-white transition-colors hover:border-[#b9bbb8]"
              onClick={() => notify('More actions selected')}
            >
              <Icon name="more" size={17} />
            </button>
          </div>
        </section>

        <section className="mx-5 border border-[#dedfdb] bg-white shadow-[0_8px_28px_rgba(18,20,19,0.035)]">
          <div className="grid grid-cols-2 divide-x divide-[#e6e7e4]">
            <button className="px-4 py-4 text-left" onClick={() => notify('Cash account selected')}>
              <span className="mb-4 flex items-center gap-2 text-[10px] font-medium text-[#777b76]">
                <span className="size-2 bg-[#6259e8]" /> Cash
              </span>
              <span className="number-display block text-[20px] font-semibold tracking-[-0.03em]">$12,480.60</span>
              <span className="mt-1 block text-[9px] text-[#9a9d99]">Available now</span>
            </button>
            <button className="px-4 py-4 text-left" onClick={() => notify('Investments selected')}>
              <span className="mb-4 flex items-center gap-2 text-[10px] font-medium text-[#777b76]">
                <span className="size-2 bg-[#bff2dd]" /> Investments
              </span>
              <span className="number-display block text-[20px] font-semibold tracking-[-0.03em]">$19,710.24</span>
              <span className="mt-1 block text-[9px] text-[#9a9d99]">+$622.10 this month</span>
            </button>
          </div>
          <button
            className="flex w-full items-center gap-3 border-t border-[#e6e7e4] bg-[#fbfbfa] px-4 py-3.5 text-left"
            onClick={() => notify('Savings plan opened')}
          >
            <span className="grid size-8 shrink-0 place-items-center bg-[#efeeff] text-[#6259e8]">
              <Icon name="arrow-up-right" size={15} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[11px] font-semibold">You’re on track this month</span>
              <span className="mt-0.5 block text-[9px] text-[#8c8f8b]">74% of your $2,400 savings goal</span>
            </span>
            <span className="h-1 w-12 bg-[#e4e3f0]">
              <span className="block h-full w-[74%] bg-[#6259e8]" />
            </span>
          </button>
        </section>

        <section className="px-5 pb-3 pt-8">
          <div className="flex items-start justify-between">
            <div>
              <p className="eyebrow">Cash flow</p>
              <p className="mt-1.5 text-[12px] text-[#7f837e]">
                <span className="font-semibold text-[#151716]">$2,684</span> spent in October
              </p>
            </div>
            <div className="flex bg-[#eeefec] p-0.5">
              {(['1W', '1M', '3M'] as const).map((item) => (
                <button
                  className={`h-7 min-w-9 px-2 text-[9px] font-semibold transition-colors ${
                    range === item ? 'bg-white text-[#151716] shadow-sm' : 'text-[#858984]'
                  }`}
                  key={item}
                  onClick={() => setRange(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div className="relative mt-5 h-[142px]">
            <div className="absolute inset-x-0 top-0 flex justify-between">
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((bar) => {
                const heights =
                  range === '1W'
                    ? [34, 52, 38, 82, 62, 94, 72, 48, 86, 108, 72, 98]
                    : range === '3M'
                      ? [54, 67, 42, 72, 88, 76, 110, 93, 118, 96, 124, 106]
                      : [42, 58, 48, 76, 62, 88, 70, 98, 78, 112, 92, 122]
                return (
                  <span className="relative flex h-[122px] w-[18px] items-end bg-[#f0f1ef]" key={bar}>
                    <span
                      className={`block w-full transition-all duration-300 ${
                        bar === 10 ? 'bg-[#6259e8]' : 'bg-[#c7c9c5]'
                      }`}
                      style={{ height: `${heights[bar]}px` }}
                    />
                  </span>
                )
              })}
            </div>
            <div className="absolute bottom-0 flex w-full justify-between text-[8px] font-medium uppercase tracking-[0.06em] text-[#a0a39f]">
              <span>Oct 01</span>
              <span>Oct 10</span>
              <span>Oct 20</span>
              <span>Oct 30</span>
            </div>
          </div>
        </section>

        <section className="px-5 pb-28 pt-7">
          <div className="mb-3 flex items-center justify-between">
            <p className="eyebrow">Recent activity</p>
            <button className="text-[10px] font-semibold text-[#6259e8]" onClick={() => notify('All activity selected')}>
              View all
            </button>
          </div>
          <div className="border-t border-[#d9dbd7]">
            {transactions.map((transaction) => (
              <button
                className="group flex w-full items-center gap-3 border-b border-[#e5e6e3] py-3.5 text-left"
                key={transaction.name}
                onClick={() => notify(transaction.name)}
              >
                <span
                  className={`grid size-9 place-items-center text-[11px] font-bold ${
                    transaction.theme === 'dark'
                      ? 'bg-[#181a19] text-white'
                      : transaction.theme === 'violet'
                        ? 'bg-[#6259e8] text-white'
                        : transaction.theme === 'sand'
                          ? 'bg-[#eee7da] text-[#5a4e3f]'
                          : 'bg-[#dff5eb] text-[#176344]'
                  }`}
                >
                  {transaction.mark}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[12px] font-semibold">{transaction.name}</span>
                  <span className="mt-0.5 block text-[9px] text-[#939692]">{transaction.meta}</span>
                </span>
                <span className={`number-display text-[12px] font-semibold ${transaction.income ? 'text-[#23815d]' : ''}`}>
                  {transaction.amount}
                </span>
              </button>
            ))}
          </div>
        </section>
          </>
        )}

        {activeNav === 'Activity' && (
          <div className="px-5 pb-28 pt-7">
            <div className="flex items-end justify-between">
              <div>
                <p className="eyebrow">Money movement</p>
                <h1 className="mt-2 text-[29px] font-semibold tracking-[-0.045em]">Activity</h1>
              </div>
              <button
                aria-label="Search activity"
                className="grid size-10 place-items-center border border-[#d8dad6] bg-white text-[#626662]"
                onClick={() => notify('Activity search selected')}
              >
                <Icon name="search" size={17} />
              </button>
            </div>

            <div className="mt-7 grid grid-cols-3 border border-[#dedfdb] bg-white">
              {[
                ['Income', '$5,380', 'text-[#23815d]'],
                ['Spent', '$2,684', 'text-[#151716]'],
                ['Net', '+$2,696', 'text-[#6259e8]'],
              ].map(([label, value, color], index) => (
                <div className={`px-3 py-4 ${index > 0 ? 'border-l border-[#e6e7e4]' : ''}`} key={label}>
                  <p className="text-[9px] text-[#919490]">{label}</p>
                  <p className={`number-display mt-2 text-[14px] font-semibold ${color}`}>{value}</p>
                </div>
              ))}
            </div>

            <div className="mt-7 flex gap-2">
              {['All', 'Money in', 'Money out'].map((filter, index) => (
                <button
                  className={`h-8 border px-3 text-[9px] font-semibold ${
                    index === 0 ? 'border-[#151716] bg-[#151716] text-white' : 'border-[#d8dad6] bg-white text-[#6f736e]'
                  }`}
                  key={filter}
                  onClick={() => notify(`${filter} transactions selected`)}
                >
                  {filter}
                </button>
              ))}
            </div>

            <div className="mt-5">
              <div className="mb-3 flex items-center justify-between">
                <p className="eyebrow">October</p>
                <span className="text-[9px] text-[#929591]">6 transactions</span>
              </div>
              <div className="border-t border-[#d9dbd7]">
                {activityItems.map((transaction) => (
                  <button
                    className="flex w-full items-center gap-3 border-b border-[#e5e6e3] py-4 text-left"
                    key={transaction.name}
                    onClick={() => notify(transaction.name)}
                  >
                    <span className="grid size-9 place-items-center bg-white text-[11px] font-bold text-[#454845] shadow-[inset_0_0_0_1px_#e0e2de]">
                      {transaction.mark}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[12px] font-semibold">{transaction.name}</span>
                      <span className="mt-0.5 block text-[9px] text-[#939692]">{transaction.meta}</span>
                    </span>
                    <span className={`number-display text-[12px] font-semibold ${transaction.income ? 'text-[#23815d]' : ''}`}>
                      {transaction.amount}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeNav === 'Cards' && (
          <div className="px-5 pb-28 pt-7">
            <div>
              <p className="eyebrow">Control center</p>
              <h1 className="mt-2 text-[29px] font-semibold tracking-[-0.045em]">Cards</h1>
            </div>

            <div className={`relative mt-7 overflow-hidden p-6 text-white transition-colors ${cardFrozen ? 'bg-[#565a57]' : 'bg-[#171918]'}`}>
              <div className="card-orbit absolute -right-16 -top-20 size-60 border border-white/10" />
              <div className="card-orbit absolute -right-7 -top-10 size-40 border border-[#6259e8]/60" />
              <div className="relative flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <BrandMark />
                  <span className="text-[15px] font-bold tracking-[-0.04em]">vela</span>
                </div>
                <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-white/50">
                  {cardFrozen ? 'Frozen' : 'Signature'}
                </span>
              </div>
              <p className="number-display relative mt-16 text-[18px] tracking-[0.15em]">•••• 4729</p>
              <div className="relative mt-6 flex items-end justify-between">
                <div>
                  <p className="text-[7px] uppercase tracking-[0.16em] text-white/40">Cardholder</p>
                  <p className="mt-1 text-[10px] font-semibold tracking-[0.08em]">ALEX RIVERA</p>
                </div>
                <div className="flex -space-x-2">
                  <span className="size-7 bg-[#ff6b55]/90" />
                  <span className="size-7 bg-[#f6c85f]/90" />
                </div>
              </div>
            </div>

            <div className="mt-3 flex justify-between bg-[#efeeff] px-4 py-3 text-[10px] text-[#5149c5]">
              <span>Available to spend</span>
              <span className="number-display font-semibold">$7,520.00</span>
            </div>

            <div className="mt-7 grid grid-cols-3 gap-2">
              {[
                ['Freeze', cardFrozen ? 'Unfreeze' : 'Freeze', 'card' as IconName],
                ['Details', 'Details', 'more' as IconName],
                ['Add card', 'Add card', 'plus' as IconName],
              ].map(([action, label, icon]) => (
                <button
                  className="flex h-[74px] flex-col items-center justify-center gap-2 border border-[#dedfdb] bg-white text-[9px] font-semibold"
                  key={action}
                  onClick={() => {
                    if (action === 'Freeze') setCardFrozen((frozen) => !frozen)
                    notify(action === 'Freeze' ? `Card ${cardFrozen ? 'unfrozen' : 'frozen'}` : `${action} selected`)
                  }}
                >
                  <Icon name={icon as IconName} size={17} />
                  {label}
                </button>
              ))}
            </div>

            <div className="mt-8">
              <div className="flex items-center justify-between">
                <p className="eyebrow">Card settings</p>
                <span className="size-2 bg-[#23815d]" />
              </div>
              <div className="mt-3 border-t border-[#d9dbd7]">
                {['Spending limits', 'Online transactions', 'Travel notice'].map((setting) => (
                  <button
                    className="flex w-full items-center justify-between border-b border-[#e5e6e3] py-4 text-[11px] font-semibold"
                    key={setting}
                    onClick={() => notify(`${setting} selected`)}
                  >
                    {setting}
                    <Icon name="chevron" size={14} />
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeNav === 'Accounts' && (
          <div className="px-5 pb-28 pt-7">
            <div className="flex items-end justify-between">
              <div>
                <p className="eyebrow">Portfolio</p>
                <h1 className="mt-2 text-[29px] font-semibold tracking-[-0.045em]">Accounts</h1>
              </div>
              <button
                className="grid size-10 place-items-center bg-[#6259e8] text-white"
                onClick={() => notify('Add account selected')}
                aria-label="Add account"
              >
                <Icon name="plus" size={18} />
              </button>
            </div>

            <div className="mt-7 bg-[#171918] p-5 text-white">
              <p className="text-[9px] uppercase tracking-[0.1em] text-white/50">Combined balance</p>
              <p className="number-display mt-3 text-[31px] font-semibold tracking-[-0.045em]">$32,190.84</p>
              <div className="mt-5 flex items-center gap-2 text-[9px] text-white/60">
                <span className="h-1.5 w-28 bg-white/15">
                  <span className="block h-full w-[61%] bg-[#bff2dd]" />
                </span>
                61% invested
              </div>
            </div>

            <div className="mt-8">
              <p className="eyebrow">Your accounts</p>
              <div className="mt-3 border-t border-[#d9dbd7]">
                {[
                  ['Vela Cash', 'Primary · •• 8042', '$12,480.60', 'bg-[#6259e8]'],
                  ['Investments', 'Individual brokerage', '$19,710.24', 'bg-[#bff2dd]'],
                  ['Daily checking', 'Connected · •• 6190', '$0.00', 'bg-[#d9dbd7]'],
                ].map(([name, detail, amount, color]) => (
                  <button
                    className="flex w-full items-center gap-3 border-b border-[#e5e6e3] py-4 text-left"
                    key={name}
                    onClick={() => notify(`${name} selected`)}
                  >
                    <span className={`size-9 shrink-0 ${color}`} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[12px] font-semibold">{name}</span>
                      <span className="mt-0.5 block text-[9px] text-[#939692]">{detail}</span>
                    </span>
                    <span className="number-display text-[12px] font-semibold">{amount}</span>
                    <Icon name="chevron" size={13} />
                  </button>
                ))}
              </div>
            </div>

            <button
              className="mt-7 flex w-full items-center justify-between border border-[#d8dad6] bg-white px-4 py-4 text-left"
              onClick={() => notify('Link institution selected')}
            >
              <span>
                <span className="block text-[11px] font-semibold">Link another institution</span>
                <span className="mt-1 block text-[9px] text-[#939692]">Securely connect an external account</span>
              </span>
              <Icon name="plus" size={16} />
            </button>
          </div>
        )}

        <nav className="fixed bottom-0 left-1/2 z-20 flex h-[76px] w-full max-w-[430px] -translate-x-1/2 border-t border-[#dcded9] bg-[#f7f8f6]/95 px-2 backdrop-blur-xl">
          {navItems.map((item) => {
            const active = activeNav === item.name
            return (
              <button
                className={`relative flex flex-1 flex-col items-center justify-center gap-1.5 text-[9px] font-medium transition-colors ${
                  active ? 'text-[#6259e8]' : 'text-[#929691]'
                }`}
                key={item.name}
                onClick={() => {
                  setActiveNav(item.name)
                  setNotificationsOpen(false)
                  window.scrollTo({ top: 0, behavior: 'smooth' })
                }}
              >
                {active && <span className="absolute top-0 h-0.5 w-8 bg-[#6259e8]" />}
                <Icon name={item.icon} size={18} />
                {item.name}
              </button>
            )
          })}
        </nav>

        {notificationsOpen && (
          <>
            <button
              aria-label="Close notifications"
              className="fixed inset-0 z-30 cursor-default bg-[#151716]/20"
              onClick={() => setNotificationsOpen(false)}
            />
            <aside className="fixed left-1/2 top-[76px] z-40 max-h-[calc(100dvh-76px)] w-full max-w-[430px] -translate-x-1/2 overflow-y-auto border-t border-[#e3e5e1] bg-[#f7f8f6] shadow-[0_24px_60px_rgba(18,20,19,0.22)]">
              <div className="flex items-center justify-between border-b border-[#dedfdb] px-5 py-5">
                <div>
                  <p className="eyebrow">Inbox</p>
                  <h2 className="mt-1.5 text-[20px] font-semibold tracking-[-0.03em]">Notifications</h2>
                </div>
                <button
                  className="text-[9px] font-semibold text-[#6259e8]"
                  onClick={() => setNotifications((items) => items.map((item) => ({ ...item, read: true })))}
                >
                  Mark all read
                </button>
              </div>
              {notifications.length ? (
                <div>
                  {notifications.map((item) => (
                    <button
                      className="flex w-full gap-3 border-b border-[#e5e6e3] px-5 py-4 text-left"
                      key={item.id}
                      onClick={() =>
                        setNotifications((items) =>
                          items.map((notification) =>
                            notification.id === item.id ? { ...notification, read: true } : notification,
                          ),
                        )
                      }
                    >
                      <span className={`mt-1 size-2 shrink-0 ${item.read ? 'bg-[#d8dad6]' : 'bg-[#6259e8]'}`} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[11px] font-semibold">{item.title}</span>
                        <span className="mt-1 block text-[10px] text-[#777b76]">{item.detail}</span>
                      </span>
                      <span className="text-[8px] text-[#9a9d99]">{item.time}</span>
                    </button>
                  ))}
                  <button
                    className="w-full py-4 text-[9px] font-semibold text-[#777b76]"
                    onClick={() => setNotifications([])}
                  >
                    Clear notifications
                  </button>
                </div>
              ) : (
                <div className="px-5 py-16 text-center">
                  <span className="mx-auto grid size-11 place-items-center bg-[#efeeff] text-[#6259e8]">
                    <Icon name="bell" size={18} />
                  </span>
                  <p className="mt-4 text-[12px] font-semibold">You’re all caught up</p>
                  <p className="mt-1 text-[9px] text-[#939692]">New updates will appear here.</p>
                </div>
              )}
            </aside>
          </>
        )}

        {toast && (
          <div className="fixed bottom-24 left-1/2 z-30 -translate-x-1/2 whitespace-nowrap bg-[#181a19] px-4 py-2.5 text-[10px] font-medium text-white shadow-xl">
            {toast}
          </div>
        )}
      </div>
    </main>
  )
}
