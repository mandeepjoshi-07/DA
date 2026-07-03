"use client"

import { useState } from 'react'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { X, Plus } from 'lucide-react'

interface CategoryManagerProps {
  categories: string[]
  onChange: (categories: string[]) => void
}

export function CategoryManager({ categories, onChange }: CategoryManagerProps) {
  const [newCategory, setNewCategory] = useState('')

  const addCategory = () => {
    if (newCategory.trim() && !categories.includes(newCategory.trim())) {
      onChange([...categories, newCategory.trim()])
      setNewCategory('')
    }
  }

  const removeCategory = (category: string) => {
    onChange(categories.filter(c => c !== category))
  }

  return (
    <div className="space-y-2">
      <Label>Categories</Label>
      <div className="flex gap-2">
        <Input
          placeholder="Add category..."
          value={newCategory}
          onChange={(e) => setNewCategory(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              addCategory()
            }
          }}
        />
        <Button 
          type="button" 
          onClick={addCategory} 
          size="icon"
          disabled={!newCategory.trim()}
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>
      {categories.length > 0 && (
        <div className="flex flex-wrap gap-2 mt-2">
          {categories.map((category) => (
            <Badge key={category} variant="secondary" className="gap-1">
              {category}
              <button
                type="button"
                onClick={() => removeCategory(category)}
                className="ml-1 hover:text-destructive"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}
    </div>
  )
}

