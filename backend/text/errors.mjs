import {PublicError} from '../errors.mjs'

export class TextError extends PublicError{
 constructor(code,unknown=false,usage={}){
  super(code,422);this.unknown=unknown;this.usage=usage||{}
 }
}
