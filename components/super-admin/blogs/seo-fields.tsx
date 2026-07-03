"use client"

import { useState } from 'react'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Info, ChevronDown, ChevronUp } from 'lucide-react'

interface SEOFieldsProps {
  metaTitle?: string
  metaDescription?: string
  metaKeywords?: string
  structuredData?: any
  onTitleChange: (title: string) => void
  onDescriptionChange: (description: string) => void
  onKeywordsChange: (keywords: string) => void
  onStructuredDataChange: (data: any) => void
}

export function SEOFields({
  metaTitle = '',
  metaDescription = '',
  metaKeywords = '',
  structuredData = null,
  onTitleChange,
  onDescriptionChange,
  onKeywordsChange,
  onStructuredDataChange
}: SEOFieldsProps) {
  const [showStructuredData, setShowStructuredData] = useState(false)
  const [structuredDataJson, setStructuredDataJson] = useState(() => {
    try {
      return structuredData ? JSON.stringify(structuredData, null, 2) : ''
    } catch {
      return ''
    }
  })
  const [jsonError, setJsonError] = useState('')

  const handleStructuredDataChange = (value: string) => {
    setStructuredDataJson(value)
    setJsonError('')
    
    if (!value.trim()) {
      onStructuredDataChange(null)
      return
    }

    try {
      const parsed = JSON.parse(value)
      onStructuredDataChange(parsed)
    } catch (error) {
      setJsonError('Invalid JSON format')
    }
  }

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold">SEO Settings</h3>
      
      <div className="space-y-2">
        <Label htmlFor="metaTitle">
          Meta Title ({metaTitle.length}/191)
        </Label>
        <Input
          id="metaTitle"
          placeholder="SEO title for search engines (recommended: 60 chars, max: 191)"
          value={metaTitle}
          onChange={(e) => {
            const newValue = e.target.value
            if (newValue.length <= 191) {
              onTitleChange(newValue)
            }
          }}
          maxLength={191}
        />
        {metaTitle.length > 191 ? (
          <p className="text-xs text-destructive">Meta Title must be 191 characters or less</p>
        ) : metaTitle.length > 60 ? (
          <p className="text-xs text-yellow-600">Recommended: Keep under 60 characters for better SEO</p>
        ) : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="metaDescription">
          Meta Description ({metaDescription.length}/160)
        </Label>
        <Textarea
          id="metaDescription"
          placeholder="Brief description for search engines"
          value={metaDescription}
          onChange={(e) => onDescriptionChange(e.target.value)}
          maxLength={160}
          rows={3}
        />
        {metaDescription.length > 160 && (
          <p className="text-xs text-destructive">Description is too long</p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="metaKeywords">
          Meta Keywords
        </Label>
        <Input
          id="metaKeywords"
          placeholder="comma, separated, keywords"
          value={metaKeywords}
          onChange={(e) => onKeywordsChange(e.target.value)}
        />
        <p className="text-xs text-muted-foreground">
          Separate keywords with commas
        </p>
      </div>

      {/* Structured Data Section */}
      <div className="space-y-2 pt-4 border-t">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Label htmlFor="structuredData" className="text-base font-semibold">
              Structured Data (JSON-LD)
            </Label>
            <Info className="h-4 w-4 text-muted-foreground" />
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setShowStructuredData(!showStructuredData)}
          >
            {showStructuredData ? (
              <>
                <ChevronUp className="h-4 w-4 mr-1" />
                Hide
              </>
            ) : (
              <>
                <ChevronDown className="h-4 w-4 mr-1" />
                Show
              </>
            )}
          </Button>
        </div>
        
        {showStructuredData && (
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">JSON-LD Structured Data</CardTitle>
              <p className="text-xs text-muted-foreground mt-1">
                Add structured data in JSON-LD format for better SEO. This helps search engines understand your content better.
              </p>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <Textarea
                  id="structuredData"
                  placeholder='{"@context": "https://schema.org", "@type": "Article", ...}'
                  value={structuredDataJson}
                  onChange={(e) => handleStructuredDataChange(e.target.value)}
                  rows={12}
                  className="font-mono text-sm"
                />
                {jsonError && (
                  <p className="text-xs text-destructive">{jsonError}</p>
                )}
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const defaultSchema = {
                        "@context": "https://schema.org",
                        "@type": "Article",
                        "headline": "",
                        "description": "",
                        "image": "",
                        "datePublished": "",
                        "dateModified": "",
                        "author": {
                          "@type": "Person",
                          "name": ""
                        },
                        "publisher": {
                          "@type": "Organization",
                          "name": "Duct Architect",
                          "logo": {
                            "@type": "ImageObject",
                            "url": ""
                          }
                        }
                      }
                      const jsonString = JSON.stringify(defaultSchema, null, 2)
                      setStructuredDataJson(jsonString)
                      onStructuredDataChange(defaultSchema)
                      setJsonError('')
                    }}
                  >
                    Use Article Template
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setStructuredDataJson('')
                      onStructuredDataChange(null)
                      setJsonError('')
                    }}
                  >
                    Clear
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Tip: Use the template button to generate a basic Article schema, then customize it with your content.
                </p>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}

