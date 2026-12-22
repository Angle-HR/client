import { createContext, useContext } from 'react'

/**
 * True inside a Modal, so a field that grows (the text area) can stop before
 * it pushes the modal off the screen. Not in Figma.
 */
const InModalContext = createContext(false)

const useInModal = (): boolean => useContext(InModalContext)

export { InModalContext, useInModal }
