import type { Request, Response } from 'express';
import type { AuthService } from '../services/authService';

export class AuthController {
  constructor(private readonly authService: AuthService) {}

  public register = async (req: Request, res: Response): Promise<void> => {
    const result = await this.authService.register(req.body ?? {});
    res.status(201).json(result);
  };

  public login = async (req: Request, res: Response): Promise<void> => {
    const result = await this.authService.login(req.body ?? {});
    res.status(200).json(result);
  };
}
