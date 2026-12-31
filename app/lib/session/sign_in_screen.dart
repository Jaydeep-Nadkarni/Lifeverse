import 'package:flutter/material.dart';

import '../shared/action_builder.dart';
import 'session.dart';

class SignInScreen extends StatelessWidget {
  const SignInScreen({super.key, required this.session});

  final Session session;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            crossAxisAlignment: CrossAxisAlignment.start,
            spacing: 24,
            children: [
              Text('LIFEVERSE', style: Theme.of(context).textTheme.headlineLarge),
              const Text('Small, steady progress in health, wealth, career and wellness.'),
              if (session.canSignIn)
                ActionBuilder(
                  builder: (context, busy, run) => FilledButton(
                    onPressed: busy ? null : () => run(session.signIn),
                    child: Text(busy ? 'Signing you in…' : 'Sign in with Google'),
                  ),
                )
              else
                const Text('Sign-in is not set up. Add GOOGLE_CLIENT_ID to the app settings.'),
            ],
          ),
        ),
      ),
    );
  }
}
