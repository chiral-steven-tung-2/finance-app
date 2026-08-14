import { cn } from '../../lib/utils'

function Card({ className, ...props }) { return <div className={cn('ui-card', className)} {...props} /> }
function CardHeader({ className, ...props }) { return <div className={cn('ui-card-header', className)} {...props} /> }
function CardTitle({ className, ...props }) { return <div className={cn('ui-card-title', className)} {...props} /> }
function CardContent({ className, ...props }) { return <div className={cn('ui-card-content', className)} {...props} /> }

export { Card, CardHeader, CardTitle, CardContent }