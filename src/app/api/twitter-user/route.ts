import { lookupProfile } from '@/lib/x-profile'
import { NextRequest, NextResponse } from 'next/server'

// Helper function to format usernames (e.g., "john_doe_123" -> "John Doe 123")
function formatUsername(username: string): string {
  if (!username) return '';
  return username
    .split(/[_.-]/)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const username = searchParams.get('username')

  console.log('=== TWITTER USER API START ===')
  console.log('Username:', username)

  if (!username) {
    return NextResponse.json({ error: 'Username is required' }, { status: 400 })
  }

  const cleanUsername = username.replace('@', '').trim()

  const user = await lookupProfile(cleanUsername, 10000)
  if (user) {
    const userData = {
      id: user.id,
      username: cleanUsername,
      name: user.name || formatUsername(cleanUsername),
      profile_image_url: user.profilePicture?.replace('_normal', '_400x400') || `https://unavatar.io/twitter/${cleanUsername}`,
      bio: user.description || null,
      followers_count: user.followers ?? null,
      following_count: user.following ?? null,
      tweet_count: user.statusesCount ?? null,
      verified: user.isVerified || false,
      isBlueVerified: user.isBlueVerified || false,
      verifiedType: user.verifiedType || null,
      created_at: user.createdAt || null,
      location: user.location || null,
      url: user.url || null,
      protected: user.protected || false,
      favouritesCount: user.favouritesCount ?? null,
      mediaCount: user.mediaCount ?? null,
      canDm: user.canDm || false,
      coverPicture: user.coverPicture || null,
    }
    return NextResponse.json(userData)
  }

  // Enhanced fallback: Try multiple sources for better user data
  try {
    console.log(`Falling back to enhanced data collection for ${cleanUsername}`)
    
    // Check user existence via unavatar
    const avatarResponse = await fetch(`https://unavatar.io/twitter/${cleanUsername}`, {
      method: 'HEAD',
      signal: AbortSignal.timeout(5000)
    });
    
    if (avatarResponse.ok) {
      console.log(`User ${cleanUsername} confirmed to exist via unavatar.io`)
      
      // Try to get additional metadata from unavatar JSON endpoint
      let enhancedName = formatUsername(cleanUsername)
      try {
        const avatarJsonResponse = await fetch(`https://unavatar.io/twitter/${cleanUsername}?json`, {
          signal: AbortSignal.timeout(3000)
        })
        
        if (avatarJsonResponse.ok) {
          const avatarData = await avatarJsonResponse.json()
          console.log('Unavatar JSON response:', avatarData)
          
          // Some services provide display names in the JSON response
          if (avatarData.name && avatarData.name !== cleanUsername) {
            enhancedName = avatarData.name
          }
        }
      } catch (jsonError) {
        console.log('Failed to get JSON data from unavatar:', jsonError)
      }
      
      // Try to get basic info from nitter (alternative Twitter frontend)
      try {
        const nitterResponse = await fetch(`https://nitter.net/${cleanUsername}`, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
          },
          signal: AbortSignal.timeout(5000)
        })
        
        if (nitterResponse.ok) {
          const nitterHtml = await nitterResponse.text()
          
          // Try to extract display name from nitter HTML
          const displayNameMatch = nitterHtml.match(/<title>([^@]+).*<\/title>/)
          if (displayNameMatch && displayNameMatch[1] && displayNameMatch[1].trim() !== cleanUsername) {
            enhancedName = displayNameMatch[1].trim()
            console.log(`Found display name from nitter: ${enhancedName}`)
          }
          
          // Try to extract follower counts from nitter
          const followerMatch = nitterHtml.match(/(\d+(?:,\d+)*)\s*Followers/i)
          const followingMatch = nitterHtml.match(/(\d+(?:,\d+)*)\s*Following/i)
          
          let followersCount = null
          let followingCount = null
          
          if (followerMatch) {
            followersCount = parseInt(followerMatch[1].replace(/,/g, ''))
            console.log(`Found followers count from nitter: ${followersCount}`)
          }
          
          if (followingMatch) {
            followingCount = parseInt(followingMatch[1].replace(/,/g, ''))
            console.log(`Found following count from nitter: ${followingCount}`)
          }
          
          const userData = {
            id: '000000000', // Default ID for fallback
            username: cleanUsername,
            name: enhancedName,
            profile_image_url: `https://unavatar.io/twitter/${cleanUsername}`,
            bio: null,
            followers_count: followersCount,
            following_count: followingCount,
            tweet_count: null,
            verified: false,
          }
          console.log('Returning enhanced fallback data:', userData)
          return NextResponse.json(userData)
        }
      } catch (nitterError) {
        console.log('Nitter fallback failed:', nitterError)
      }
      
      // Basic fallback if enhanced methods fail
      const userData = {
        id: '000000000', // Default ID for fallback
        username: cleanUsername,
        name: enhancedName,
        profile_image_url: `https://unavatar.io/twitter/${cleanUsername}`,
        bio: null,
        followers_count: null,
        following_count: null,
        tweet_count: null,
        verified: false,
      }
      console.log('Returning basic fallback data:', userData)
      return NextResponse.json(userData)
    } else {
      console.log(`User ${cleanUsername} not found via unavatar.io (status: ${avatarResponse.status})`)
      return NextResponse.json({ error: `User ${cleanUsername} not found` }, { status: 404 })
    }
  } catch (error: any) {
    console.log(`Error during enhanced fallback for ${cleanUsername}:`, error.message)
    return NextResponse.json({ error: 'Failed to fetch user data' }, { status: 500 })
  }
}