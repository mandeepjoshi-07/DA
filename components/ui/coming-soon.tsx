"use client"

import { Card, CardContent } from "@/components/ui/card"
import { Clock } from "lucide-react"
import { cn } from "@/lib/utils"

interface ComingSoonProps {
  title?: string
  description?: string
  className?: string
}

export function ComingSoon({ 
  title = "Coming Soon", 
  description = "We're working hard to bring you this feature. It will be available soon!",
  className 
}: ComingSoonProps) {
  return (
    <Card className={cn("border-2 border-dashed", className)}>
      <CardContent className="flex flex-col items-center justify-center py-16 px-4">
        <div className="rounded-full bg-muted p-6 mb-6">
          <Clock className="h-12 w-12 text-muted-foreground" />
        </div>
        <h2 className="text-2xl font-bold mb-2">{title}</h2>
        <p className="text-muted-foreground text-center max-w-md">
          {description}
        </p>
      </CardContent>
    </Card>
  )
}
