import * as React from 'react'
import { cn } from '../../lib/utils'

const Tabs = React.createContext(null)

function TabsRoot({ value, onValueChange, className, children }) {
  return <Tabs.Provider value={{ value, onValueChange }}><div className={className}>{children}</div></Tabs.Provider>
}
function TabsList({ className, ...props }) { return <div role="tablist" className={cn('ui-tabs-list', className)} {...props} /> }
function TabsTrigger({ value, className, children, ...props }) {
  const tabs = React.useContext(Tabs)
  const active = tabs?.value === value
  return <button role="tab" aria-selected={active} data-state={active ? 'active' : 'inactive'} className={cn('ui-tabs-trigger', className)} onClick={() => tabs?.onValueChange(value)} {...props}>{children}</button>
}

export { TabsRoot as Tabs, TabsList, TabsTrigger }