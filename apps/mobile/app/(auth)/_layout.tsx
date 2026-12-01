import { Stack } from 'expo-router'
import { useReduceMotion } from '../../src/hooks/useReduceMotion'
import { Fragment } from 'react'
import { SignInProgressHost } from '../../src/components/SignInProgressHost'

export default function AuthLayout() {
  const reduceMotion = useReduceMotion()
  const motion = {
    animation: reduceMotion ? ('fade' as const) : ('slide_from_right' as const),
    fullScreenGestureEnabled: true,
  }
  return (
    <Fragment>
      <Stack
        screenOptions={{
          headerShown: false,
          ...motion,
        }}
      >
        <Stack.Screen name="welcome" />
        <Stack.Screen name="sign-in" />
        <Stack.Screen name="sign-up" />
        <Stack.Screen name="check-email" />
        <Stack.Screen name="forgot-password" />
        <Stack.Screen name="sign-in-link" />
        <Stack.Screen name="reset-password" />
        <Stack.Screen name="verify-email-success" />
      </Stack>
      {/*
        After the navigator, so it paints over whichever auth screen started
        the sign-in — and inside this group, because it has nothing to say
        anywhere else.
      */}
      <SignInProgressHost />
    </Fragment>
  )
}
