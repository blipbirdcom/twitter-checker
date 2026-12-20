import { lookupProfile } from '@/lib/x-profile'
import { NextRequest, NextResponse } from 'next/server'

// Helper function to format usernames properly
function formatUsername(username: string): string {
  if (!username) return '';
  return username
    .split(/[_.-]/)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

// Function to get real display name from TwitterAPI.io directly (faster for autocomplete)
async function getRealDisplayName(username: string): Promise<string> {
  const profile = await lookupProfile(username, 2000)
  return profile?.name || formatUsername(username)
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const query = searchParams.get('q')

  console.log('=== AUTOCOMPLETE API START ===')
  console.log('Raw query:', query)

  if (!query || query.length < 1) {
    return NextResponse.json({ suggestions: [] })
  }

  try {
    let suggestions: any[] = []
    
    // Strategy 1: Try to get real display name from the configured profile service
    console.log('Attempting to fetch real display name for autocomplete...')
    const realDisplayName = await getRealDisplayName(query)
    
    // If we got a real name that's different from formatted username, use it
    const formattedName = formatUsername(query)
    const displayName = (realDisplayName !== formattedName) ? realDisplayName : formattedName
    
    // Always provide a suggestion for responsive autocomplete
    suggestions.push({
      username: query,
      name: displayName,
      profile_image_url: `https://unavatar.io/twitter/${query}`,
    })

    console.log('Enhanced autocomplete suggestions:', suggestions)
    return NextResponse.json({ suggestions })

  } catch (error) {
    console.error('Autocomplete error:', error)
    
    // Simple fallback with proper formatting
    const fallbackSuggestions = [{
      username: query,
      name: formatUsername(query),
      profile_image_url: `https://unavatar.io/twitter/${query}`,
    }]
    
    return NextResponse.json({ suggestions: fallbackSuggestions })
  }
}