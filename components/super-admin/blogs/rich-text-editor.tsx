"use client"

import { useState, useEffect, useRef } from 'react'
import dynamic from 'next/dynamic'
// CKEditor styles are imported globally in `app/layout.tsx`

interface RichTextEditorProps {
  content: string
  onChange: (content: string) => void
}

// Internal editor component
function CKEditorInternal({ content, onChange }: RichTextEditorProps) {
  const [editorData, setEditorData] = useState(content || '')
  const [isEditorReady, setIsEditorReady] = useState(false)
  const CKEditorComponentRef = useRef<any>(null)
  const EditorPluginsRef = useRef<any>(null)
  const editorInstanceRef = useRef<any>(null)

  // Safely destroy the editor instance on unmount
  useEffect(() => {
    return () => {
      if (editorInstanceRef.current && typeof editorInstanceRef.current.destroy === 'function') {
        editorInstanceRef.current.destroy().catch(() => {})
        editorInstanceRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    // Dynamically import CKEditor modules only on client
    Promise.all([
      import('@ckeditor/ckeditor5-react').then((mod) => mod.CKEditor),
      import('ckeditor5').then((mod) => ({
        ClassicEditor: mod.ClassicEditor,
        Essentials: mod.Essentials,
        Paragraph: mod.Paragraph,
        Heading: mod.Heading,
        Bold: mod.Bold,
        Italic: mod.Italic,
        Underline: mod.Underline,
        Strikethrough: mod.Strikethrough,
        Code: mod.Code,
        BlockQuote: mod.BlockQuote,
        Link: mod.Link,
        List: mod.List,
        Alignment: mod.Alignment,
        Indent: mod.Indent,
        Undo: mod.Undo,
        Font: mod.Font,
        Table: mod.Table,
        TableToolbar: mod.TableToolbar,
        Image: mod.Image,
        ImageCaption: mod.ImageCaption,
        ImageStyle: mod.ImageStyle,
        ImageToolbar: mod.ImageToolbar,
        ImageUpload: mod.ImageUpload,
        ImageResize: mod.ImageResize,
        SimpleUploadAdapter: mod.SimpleUploadAdapter,
        CodeBlock: mod.CodeBlock,
        HorizontalLine: mod.HorizontalLine,
        SpecialCharacters: mod.SpecialCharacters,
        SpecialCharactersEssentials: mod.SpecialCharactersEssentials,
        SourceEditing: mod.SourceEditing,
        Plugin: mod.Plugin,
        ButtonView: mod.ButtonView,
      })),
    ]).then(([CKEditor, plugins]) => {
      // Create custom Table of Contents plugin
      class TableOfContents extends plugins.Plugin {
        static get pluginName() {
          return 'TableOfContents'
        }

        init() {
          const editor = this.editor

          // Add command to insert table of contents
          ;(editor.commands as any).add('insertTableOfContents', {
            execute: (): void => {
              const data = editor.getData()

              // Parse HTML to extract headings
              const parser = new DOMParser()
              const doc = parser.parseFromString(data, 'text/html')
              const headings = doc.querySelectorAll('h1, h2, h3, h4, h5, h6')

              if (headings.length === 0) {
                alert('No headings found in the content. Please add headings first.')
                return
              }

              // Generate IDs for headings if they don't have them and collect heading data
              const headingData: Array<{ level: number; text: string; id: string }> = []
              headings.forEach((heading, index) => {
                let id = heading.id
                if (!id) {
                  // Generate slug from heading text
                  const text = heading.textContent || ''
                  id = text
                    .toLowerCase()
                    .trim()
                    .replace(/[^\w\s-]/g, '')
                    .replace(/[\s_-]+/g, '-')
                    .replace(/^-+|-+$/g, '') || `heading-${index + 1}`
                  heading.id = id
                }

                const level = parseInt(heading.tagName.charAt(1))
                headingData.push({
                  level,
                  text: heading.textContent || '',
                  id: heading.id,
                })
              })

              // Build table of contents HTML with proper nesting
              let tocHtml = '<div class="table-of-contents" style="border: 1px solid #e0e0e0; border-radius: 4px; padding: 16px; margin: 16px 0; background-color: #f9f9f9;">'
              tocHtml += '<h3 style="margin-top: 0; margin-bottom: 12px; font-size: 18px; font-weight: 600;">Table of Contents</h3>'
              tocHtml += '<ul style="margin: 0; padding-left: 20px; list-style-type: none;">'

              let stack: Array<{ level: number; open: boolean }> = []
              
              headingData.forEach((heading, idx) => {
                // Close tags for levels that are deeper than current
                while (stack.length > 0 && stack[stack.length - 1].level >= heading.level) {
                  const last = stack.pop()
                  if (last && last.open) {
                    tocHtml += '</ul></li>'
                  }
                }

                // Open new list item
                tocHtml += '<li>'
                tocHtml += `<a href="#${heading.id}" style="color: #0066cc; text-decoration: none; display: block; padding: 4px 0;">${heading.text}</a>`

                // Check if next heading is nested
                const nextHeading = idx < headingData.length - 1 ? headingData[idx + 1] : null
                if (nextHeading && nextHeading.level > heading.level) {
                  tocHtml += '<ul style="margin: 0; padding-left: 20px; list-style-type: none;">'
                  stack.push({ level: heading.level, open: true })
                } else {
                  tocHtml += '</li>'
                  stack.push({ level: heading.level, open: false })
                }
              })

              // Close any remaining open tags
              while (stack.length > 0) {
                const last = stack.pop()
                if (last && last.open) {
                  tocHtml += '</ul></li>'
                } else if (last) {
                  // Already closed
                }
              }

              tocHtml += '</ul></div>'

              // Get current content and update headings with IDs
              let updatedData = editor.getData()
              const updatedDoc = parser.parseFromString(updatedData, 'text/html')
              
              // Apply IDs to headings in the document
              updatedDoc.querySelectorAll('h1, h2, h3, h4, h5, h6').forEach((heading, index) => {
                if (!heading.id) {
                  const text = heading.textContent || ''
                  const id = text
                    .toLowerCase()
                    .trim()
                    .replace(/[^\w\s-]/g, '')
                    .replace(/[\s_-]+/g, '-')
                    .replace(/^-+|-+$/g, '') || `heading-${index + 1}`
                  heading.id = id
                }
              })

              // Get the updated HTML
              const updatedHtml = updatedDoc.body.innerHTML

              // Insert TOC at the beginning of the content
              const finalHtml = tocHtml + updatedHtml

              // Update editor with new content
              editor.setData(finalHtml)
            },
          })

          // Add button to toolbar
          editor.ui.componentFactory.add('tableOfContents', (locale: any) => {
            const view = new plugins.ButtonView(locale)

            view.set({
              label: 'Insert Table of Contents',
              icon: '<svg viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg"><path d="M3 4h14v2H3V4zm0 4h14v2H3V8zm0 4h14v2H3v-2zm0 4h8v2H3v-2z"/></svg>',
              tooltip: true,
            })

            view.on('execute', () => {
              editor.execute('insertTableOfContents')
            })

            return view
          })
        }
      }

      // Store the custom plugin
      (plugins as any).TableOfContents = TableOfContents
      
      CKEditorComponentRef.current = CKEditor
      EditorPluginsRef.current = plugins
      setIsEditorReady(true)
    }).catch((error) => {
      console.error('Error loading CKEditor:', error)
    })
  }, [])

  useEffect(() => {
    setEditorData(content || '')
  }, [content])

  const handleReady = (editor: any) => {
    editorInstanceRef.current = editor
  }

  const handleChange = (_event: any, editor: any) => {
    const data = editor.getData()
    setEditorData(data)
    onChange(data)
  }

  if (!isEditorReady || !CKEditorComponentRef.current || !EditorPluginsRef.current) {
    return (
      <div className="border rounded-lg">
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-2"></div>
            <p className="text-sm text-muted-foreground">Loading editor...</p>
          </div>
        </div>
      </div>
    )
  }

  const CKEditorComponent = CKEditorComponentRef.current
  const plugins = EditorPluginsRef.current

  // Editor configuration with GPL license
  // Using individual plugins from ckeditor5 package
  const editorConfiguration = {
    // GPL License - Open source use
    licenseKey: 'GPL' as const,

    // All plugins needed for full feature set
    plugins: [
      plugins.Essentials,
      plugins.Paragraph,
      plugins.Heading,
      plugins.Bold,
      plugins.Italic,
      plugins.Underline,
      plugins.Strikethrough,
      plugins.Code,
      plugins.BlockQuote,
      plugins.Link,
      plugins.List,
      plugins.Alignment,
      plugins.Indent,
      plugins.Undo,
      plugins.Font,
      plugins.Table,
      plugins.TableToolbar,
      plugins.Image,
      plugins.ImageCaption,
      plugins.ImageStyle,
      plugins.ImageToolbar,
      plugins.ImageUpload,
      plugins.ImageResize,
      plugins.SimpleUploadAdapter,
      plugins.CodeBlock,
      plugins.HorizontalLine,
      plugins.SpecialCharacters,
      plugins.SpecialCharactersEssentials,
      plugins.SourceEditing,
      (plugins as any).TableOfContents,
    ],

    // Toolbar configuration with all features
    toolbar: {
      items: [
        'heading',
        '|',
        'bold',
        'italic',
        'underline',
        'strikethrough',
        'code',
        '|',
        'fontSize',
        'fontFamily',
        'fontColor',
        'fontBackgroundColor',
        '|',
        'alignment',
        '|',
        'numberedList',
        'bulletedList',
        '|',
        'outdent',
        'indent',
        '|',
        'link',
        'imageUpload',
        'insertTable',
        'tableOfContents',
        'blockQuote',
        'codeBlock',
        'horizontalLine',
        'specialCharacters',
        '|',
        'undo',
        'redo',
        '|',
        'sourceEditing',
      ],
      shouldNotGroupWhenFull: true,
    },

    // Heading configuration - following CKEditor 5 documentation format
    heading: {
      options: [
        { 
          model: 'paragraph', 
          title: 'Paragraph', 
          class: 'ck-heading_paragraph' 
        },
        { 
          model: 'heading1', 
          view: 'h1', 
          title: 'Heading 1', 
          class: 'ck-heading_heading1' 
        },
        { 
          model: 'heading2', 
          view: 'h2', 
          title: 'Heading 2', 
          class: 'ck-heading_heading2' 
        },
        { 
          model: 'heading3', 
          view: 'h3', 
          title: 'Heading 3', 
          class: 'ck-heading_heading3' 
        },
        { 
          model: 'heading4', 
          view: 'h4', 
          title: 'Heading 4', 
          class: 'ck-heading_heading4' 
        },
        { 
          model: 'heading5', 
          view: 'h5', 
          title: 'Heading 5', 
          class: 'ck-heading_heading5' 
        },
        { 
          model: 'heading6', 
          view: 'h6', 
          title: 'Heading 6', 
          class: 'ck-heading_heading6' 
        },
      ],
    },

    // Font size options
    fontSize: {
      options: [9, 11, 13, 'default', 17, 19, 21, 24, 36],
    },

    // Image configuration
    image: {
      toolbar: [
        'imageStyle:inline',
        'imageStyle:block',
        'imageStyle:side',
        '|',
        'toggleImageCaption',
        'imageTextAlternative',
        '|',
        'imageResize',
      ],
    },

    // Table configuration
    table: {
      contentToolbar: [
        'tableColumn',
        'tableRow',
        'mergeTableCells',
      ],
    },

    // Image upload configuration
    simpleUpload: {
      uploadUrl: '/api/super-admin/blogs/upload-media',
      withCredentials: false,
      headers: {
        'X-CSRF-TOKEN': 'CSRF-Token',
      },
    },
  }

  return (
    <div className="border rounded-lg">
      <CKEditorComponent
        editor={plugins.ClassicEditor}
        config={editorConfiguration}
        data={editorData}
        onReady={handleReady}
        onChange={handleChange}
      />
    </div>
  )
}

// Export wrapped component with dynamic loading to prevent SSR
export const RichTextEditor = dynamic(
  () => Promise.resolve(CKEditorInternal),
  { ssr: false }
)
